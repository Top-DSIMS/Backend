import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  LeaveRequestStatus,
  LicenseClass,
  NotificationEntityType,
  Prisma,
  RescheduleRequestStatus,
  SchedulingHistoryAction,
  SessionStatus,
  VehicleStatus,
  VehicleSubstatus,
  WaitlistOfferStatus,
} from '../../../../prisma/generated/client';
import { PrismaService } from '../../../prisma/prisma.service';
import { generateReferenceId } from '../../../utils/reference-id';
import {
  NotificationChannel,
  NotificationDispatcherService,
} from '../../notification/notification-dispatcher.service';
import {
  requireTrainee,
  requireTraineeEnrollment,
} from '../../enrollment/shared/trainee-identity';
import { FleetService } from '../../fleet/fleet.service';
import {
  isWithinRecurringAvailability,
  toMinutesOfDay,
} from '../shared/availability.helper';
import {
  ATTENDANCE_RECORD_PREFIX,
  RESCHEDULE_REQUEST_PREFIX,
  SESSION_SUBSTITUTION_PREFIX,
  STANDARD_SESSION_DURATION_MINUTES,
  TRAINING_SESSION_PREFIX,
  WAITLIST_ENTRY_PREFIX,
  WAITLIST_OFFER_HOURS,
} from '../shared/practical-training.constants';
import {
  CreateTrainingSessionDto,
  UpdateTrainingSessionDto,
} from './dto/create-session.dto';
import {
  AutoMatchQueryDto,
  ListSessionsQueryDto,
} from './dto/list-sessions-query.dto';
import {
  CancelSessionDto,
  CreateRescheduleRequestDto,
  DecideRescheduleRequestDto,
  ReplaceVehicleDto,
  RescheduleDecision,
} from './dto/reschedule-cancel.dto';
import {
  AssignWaitlistDto,
  CreateWaitlistEntryDto,
  SetTraineeAvailabilityDto,
} from './dto/waitlist-availability.dto';

const USER_SUMMARY_SELECT = {
  id: true,
  referenceId: true,
  name: true,
  firstName: true,
  lastName: true,
  email: true,
  phoneNumber: true,
} as const;

const ACTIVE_SESSION_STATUSES: SessionStatus[] = [
  SessionStatus.SCHEDULED,
  SessionStatus.CHECKED_IN,
];

@Injectable()
export class SchedulingService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationDispatcherService,
    private readonly fleet?: FleetService,
  ) {}

  private resolveEndAt(startAt: Date, endAtStr?: string): Date {
    if (endAtStr) {
      return new Date(endAtStr);
    }
    return new Date(
      startAt.getTime() + STANDARD_SESSION_DURATION_MINUTES * 60 * 1000,
    );
  }

  private async acquireResourceLocks(
    tx: Prisma.TransactionClient,
    keys: string[],
  ): Promise<void> {
    if (typeof tx.$executeRaw !== 'function') {
      return;
    }
    // Sort keys deterministically to prevent deadlocks across concurrent bookings
    const sorted = [...new Set(keys)].sort();
    for (const key of sorted) {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${key}))`;
    }
  }

  private async validateSessionResourcesAndAvailability(
    tx: Prisma.TransactionClient,
    params: {
      traineeUserId: string;
      trainerUserId: string;
      vehicleId: string;
      yardId: string;
      startAt: Date;
      endAt: Date;
      excludeSessionId?: string;
      enrollmentId?: string;
      licenseClass?: LicenseClass;
    },
  ) {
    const {
      traineeUserId,
      trainerUserId,
      vehicleId,
      yardId,
      startAt,
      endAt,
      excludeSessionId,
      enrollmentId,
      licenseClass,
    } = params;

    if (Number.isNaN(startAt.getTime()) || Number.isNaN(endAt.getTime())) {
      throw new BadRequestException('Invalid startAt or endAt timestamp');
    }
    if (startAt >= endAt) {
      throw new BadRequestException('startAt must be earlier than endAt');
    }
    const durationMinutes = Math.round(
      (endAt.getTime() - startAt.getTime()) / 60000,
    );
    if (durationMinutes !== STANDARD_SESSION_DURATION_MINUTES) {
      throw new BadRequestException(
        'Practical training sessions must last exactly one hour',
      );
    }

    await this.acquireResourceLocks(tx, [
      `trainer:${trainerUserId}`,
      `trainee:${traineeUserId}`,
      `vehicle:${vehicleId}`,
    ]);

    const [traineeProfile, trainerProfile, vehicle, yard] = await Promise.all([
      tx.traineeProfile.findFirst({
        where: { userId: traineeUserId, deletedAt: null },
        include: { availability: true },
      }),
      tx.trainerProfile.findFirst({
        where: { userId: trainerUserId, deletedAt: null },
        include: {
          availability: true,
          unavailability: {
            where: {
              isApproved: true,
              startAt: { lt: endAt },
              endAt: { gt: startAt },
            },
          },
        },
      }),
      tx.vehicle.findFirst({
        where: { id: vehicleId, deletedAt: null },
      }),
      tx.yard.findFirst({
        where: { id: yardId, deletedAt: null, isActive: true },
      }),
    ]);

    if (!traineeProfile) {
      throw new NotFoundException(
        `Trainee profile for user ${traineeUserId} not found`,
      );
    }
    if (!trainerProfile || !trainerProfile.isActive) {
      throw new NotFoundException(
        `Active trainer profile for user ${trainerUserId} not found`,
      );
    }
    if (trainerProfile.isSafetyFlagged) {
      throw new ConflictException(
        'Trainer is currently safety-flagged and cannot be assigned sessions',
      );
    }
    if (tx.trainerDocument?.findMany) {
      const expiredDocs = await tx.trainerDocument.findMany({
        where: {
          trainerProfileId: trainerProfile.id,
          deletedAt: null,
          documentType: { in: ['DRIVING_LICENSE', 'INSTRUCTOR_PERMIT'] },
          expiresAt: { lte: new Date() },
        },
        select: { documentType: true },
      });
      if (expiredDocs.length) {
        throw new ConflictException(
          'Trainer driving license or instructor permit has expired',
        );
      }
    }
    const now = new Date();
    if (
      trainerProfile.licenseExpiresAt &&
      trainerProfile.licenseExpiresAt <= now
    ) {
      throw new ConflictException('Trainer driving license has expired');
    }
    if (
      trainerProfile.permitExpiresAt &&
      trainerProfile.permitExpiresAt <= now
    ) {
      throw new ConflictException('Trainer instructor permit has expired');
    }
    if (
      !trainerProfile.licenseNumber ||
      !trainerProfile.licenseExpiresAt ||
      !trainerProfile.instructorPermitNo ||
      !trainerProfile.permitExpiresAt
    ) {
      throw new ConflictException(
        'Trainer driving license and instructor permit details are required before scheduling',
      );
    }
    if (enrollmentId) {
      await requireTraineeEnrollment(tx, traineeProfile.id, enrollmentId);
    }
    if (tx.enrollment?.findFirst) {
      const enrollment = await tx.enrollment.findFirst({
        where: {
          ...(enrollmentId ? { id: enrollmentId } : {}),
          traineeProfileId: traineeProfile.id,
          deletedAt: null,
          status: { in: ['ENROLLED', 'IN_TRAINING'] },
        },
      });
      if (!enrollment) {
        throw new ConflictException(
          'Student must be enrolled in a class before practical training can be scheduled',
        );
      }
      if (enrollment.paymentOption === 'INSTALLMENT') {
        const paidInvoices = tx.invoice?.findMany
          ? await tx.invoice.findMany({
              where: {
                relatedEntityType: 'Enrollment',
                relatedEntityId: enrollment.id,
                status: { in: ['PAID', 'PARTIALLY_PAID'] },
              },
            })
          : [];
        const paid = paidInvoices.reduce(
          (sum: number, inv: { amountPaid: unknown }) =>
            sum + Number(inv.amountPaid),
          0,
        );
        if (paid + 1e-9 < Number(enrollment.lockedPrice) * 0.5) {
          throw new ConflictException(
            'Student must complete the first installment before practical scheduling',
          );
        }
      }
    }
    if (!vehicle) {
      throw new NotFoundException(`Vehicle ${vehicleId} not found`);
    }
    if (
      vehicle.status !== VehicleStatus.ACTIVE ||
      vehicle.statusSubstate !== VehicleSubstatus.AVAILABLE
    ) {
      throw new ConflictException(
        `Vehicle ${vehicle.plateNo} is unavailable (${vehicle.status}/${vehicle.statusSubstate})`,
      );
    }
    if (this.fleet) {
      await this.fleet.assertSchedulable(vehicleId);
    }
    if (tx.assetDriverAssignment?.findFirst) {
      const custody = await tx.assetDriverAssignment.findFirst({
        where: {
          vehicleId,
          trainerProfileId: trainerProfile.id,
          custodyStatus: 'ASSIGNED',
        },
        select: { id: true },
      });
      if (!custody) {
        throw new ConflictException(
          'Session vehicle must be assigned to the session trainer',
        );
      }
    }
    if (tx.enrollment?.findFirst) {
      const enrollment = await tx.enrollment.findFirst({
        where: {
          ...(enrollmentId ? { id: enrollmentId } : {}),
          traineeProfileId: traineeProfile.id,
          deletedAt: null,
          status: { in: ['ENROLLED', 'IN_TRAINING'] },
        },
        select: { licenseClass: true },
      });
      if (
        enrollment?.licenseClass &&
        ((licenseClass && licenseClass !== enrollment.licenseClass) ||
          (trainerProfile.licenseClass &&
            trainerProfile.licenseClass !== enrollment.licenseClass) ||
          (vehicle.licenseClass &&
            vehicle.licenseClass !== enrollment.licenseClass))
      ) {
        throw new ConflictException(
          'Trainee, trainer, and vehicle license classes must match',
        );
      }
    }
    if (!yard) {
      throw new NotFoundException(`Active yard ${yardId} not found`);
    }

    // Check recurring availability for trainer
    if (
      !isWithinRecurringAvailability(
        trainerProfile.availability,
        startAt,
        endAt,
      )
    ) {
      throw new ConflictException(
        'Trainer is unavailable during the requested working hours',
      );
    }

    // Check trainer unavailable periods (breaks, blocks, leave)
    if (trainerProfile.unavailability.length > 0) {
      throw new ConflictException(
        'Trainer has a scheduled break, leave, or unavailable period during this slot',
      );
    }

    // Check HR approved leave if trainer has an employee profile
    const empProfile = await tx.employeeProfile.findFirst({
      where: { userId: trainerUserId, deletedAt: null },
      select: { id: true },
    });
    if (empProfile) {
      const overlappingLeave = await tx.leaveRequest.findFirst({
        where: {
          employeeProfileId: empProfile.id,
          status: LeaveRequestStatus.APPROVED,
          startDate: { lt: endAt },
          endDate: { gt: startAt },
        },
        select: { id: true },
      });
      if (overlappingLeave) {
        throw new ConflictException(
          'Trainer has approved leave during the requested period',
        );
      }
    }

    // Check recurring availability for trainee
    if (
      !isWithinRecurringAvailability(
        traineeProfile.availability,
        startAt,
        endAt,
      )
    ) {
      throw new ConflictException(
        'Student is unavailable during the requested time slot',
      );
    }

    // Check overlapping active sessions for trainer, vehicle, and student
    const overlapWhere: Prisma.TrainingSessionWhereInput = {
      status: { in: ACTIVE_SESSION_STATUSES },
      startAt: { lt: endAt },
      endAt: { gt: startAt },
      ...(excludeSessionId ? { id: { not: excludeSessionId } } : {}),
    };

    const [trainerConflict, vehicleConflict, traineeConflict] =
      await Promise.all([
        tx.trainingSession.findFirst({
          where: { ...overlapWhere, trainerUserId },
          select: { id: true, referenceId: true },
        }),
        tx.trainingSession.findFirst({
          where: { ...overlapWhere, vehicleId },
          select: { id: true, referenceId: true },
        }),
        tx.trainingSession.findFirst({
          where: { ...overlapWhere, traineeUserId },
          select: { id: true, referenceId: true },
        }),
      ]);

    if (trainerConflict) {
      throw new ConflictException(
        `Trainer is already assigned to overlapping session ${trainerConflict.referenceId}`,
      );
    }
    if (vehicleConflict) {
      throw new ConflictException(
        `Vehicle is already reserved for overlapping session ${vehicleConflict.referenceId}`,
      );
    }
    if (traineeConflict) {
      throw new ConflictException(
        `Student already has an overlapping session ${traineeConflict.referenceId}`,
      );
    }

    return { yard, vehicle, trainerProfile, traineeProfile };
  }

  private async notifyRegistrars(
    senderId: string | undefined,
    title: string,
    content: string,
    entityId: string,
  ) {
    const registrars = await this.prisma.client.user.findMany({
      where: {
        deletedAt: null,
        authorityBundle: {
          name: { in: ['REGISTRAR', 'MANAGEMENT', 'PLATFORM_ADMIN'] },
        },
      },
      select: { id: true },
    });
    await Promise.all(
      registrars.map((user) =>
        this.safeNotify(
          user.id,
          senderId,
          title,
          content,
          NotificationEntityType.SESSION,
          entityId,
        ),
      ),
    );
  }

  private async safeNotify(
    recipientId: string,
    senderId: string | undefined,
    title: string,
    content: string,
    entityType: NotificationEntityType,
    entityId: string,
  ) {
    try {
      await this.notifications.dispatch({
        recipientId,
        senderId,
        title,
        content,
        entityType,
        entityId,
        channels: [NotificationChannel.IN_APP],
      });
    } catch {
      // Notification failures should not abort committed scheduling operations
    }
  }

  async createSession(
    actorUserId: string,
    dto: CreateTrainingSessionDto,
    canManage = true,
  ) {
    if (
      !canManage &&
      actorUserId !== dto.traineeUserId &&
      actorUserId !== dto.trainerUserId
    ) {
      throw new ForbiddenException(
        'Students and trainers may only schedule their own practical sessions',
      );
    }
    const startAt = new Date(dto.startAt);
    const endAt = this.resolveEndAt(startAt, dto.endAt);

    const session = await this.prisma.client.$transaction(async (tx) => {
      const { yard } = await this.validateSessionResourcesAndAvailability(tx, {
        traineeUserId: dto.traineeUserId,
        trainerUserId: dto.trainerUserId,
        vehicleId: dto.vehicleId,
        yardId: dto.yardId,
        startAt,
        endAt,
        enrollmentId: dto.enrollmentId,
        licenseClass: dto.licenseClass,
      });

      const [sessionRef, attendanceRef] = await Promise.all([
        generateReferenceId(
          tx as unknown as typeof this.prisma.client,
          'trainingSession',
          TRAINING_SESSION_PREFIX,
        ),
        generateReferenceId(
          tx as unknown as typeof this.prisma.client,
          'attendanceRecord',
          ATTENDANCE_RECORD_PREFIX,
        ),
      ]);

      const created = await tx.trainingSession.create({
        data: {
          referenceId: sessionRef,
          branchId: dto.branchId ?? yard.branchId,
          enrollmentId: dto.enrollmentId ?? null,
          licenseClass: dto.licenseClass ?? null,
          trainerUserId: dto.trainerUserId,
          traineeUserId: dto.traineeUserId,
          vehicleId: dto.vehicleId,
          yardId: dto.yardId,
          startAt,
          endAt,
          status: SessionStatus.SCHEDULED,
          notes: dto.notes?.trim() ?? null,
          createdById: actorUserId,
        },
        include: {
          trainee: { select: USER_SUMMARY_SELECT },
          trainer: { select: USER_SUMMARY_SELECT },
          vehicle: {
            select: { id: true, plateNo: true, make: true, model: true },
          },
          yard: { select: { id: true, name: true, branchId: true } },
        },
      });

      await tx.attendanceRecord.create({
        data: {
          referenceId: attendanceRef,
          sessionId: created.id,
          traineeUserId: dto.traineeUserId,
          trainerUserId: dto.trainerUserId,
          scheduledStartAt: startAt,
          scheduledEndAt: endAt,
        },
      });

      await tx.schedulingHistory.create({
        data: {
          sessionId: created.id,
          action: SchedulingHistoryAction.CREATED,
          actorUserId,
          newDataJson: {
            trainerUserId: dto.trainerUserId,
            traineeUserId: dto.traineeUserId,
            vehicleId: dto.vehicleId,
            yardId: dto.yardId,
            startAt: startAt.toISOString(),
            endAt: endAt.toISOString(),
          },
        },
      });

      return created;
    });

    await Promise.all([
      this.safeNotify(
        session.traineeUserId,
        actorUserId,
        'Practical Training Scheduled',
        `Your practical training session ${session.referenceId} is scheduled for ${session.startAt.toISOString()}.`,
        NotificationEntityType.SESSION,
        session.id,
      ),
      this.safeNotify(
        session.trainerUserId,
        actorUserId,
        'New Practical Training Assignment',
        `You have been assigned practical session ${session.referenceId} starting ${session.startAt.toISOString()}.`,
        NotificationEntityType.SESSION,
        session.id,
      ),
    ]);
    await this.notifyRegistrars(
      actorUserId,
      'Practical Training Scheduled',
      `Session ${session.referenceId} was scheduled for ${session.startAt.toISOString()}.`,
      session.id,
    );

    return session;
  }

  async listSessions(
    actorUserId: string,
    query: ListSessionsQueryDto,
    canViewAll: boolean,
  ) {
    const limit = Math.min(query.limit ?? 20, 100);
    const offset = query.offset ?? 0;

    const where: Prisma.TrainingSessionWhereInput = {
      ...(query.branchId ? { branchId: query.branchId } : {}),
      ...(query.vehicleId ? { vehicleId: query.vehicleId } : {}),
      ...(query.status ? { status: query.status } : {}),
      ...(query.from || query.to
        ? {
            startAt: {
              ...(query.from ? { gte: new Date(query.from) } : {}),
              ...(query.to ? { lte: new Date(query.to) } : {}),
            },
          }
        : {}),
    };

    if (canViewAll) {
      if (query.trainerUserId) where.trainerUserId = query.trainerUserId;
      if (query.traineeUserId) where.traineeUserId = query.traineeUserId;
    } else {
      where.OR = [
        { trainerUserId: actorUserId },
        { traineeUserId: actorUserId },
      ];
    }

    const [data, total] = await Promise.all([
      this.prisma.client.trainingSession.findMany({
        where,
        take: limit,
        skip: offset,
        orderBy: { startAt: 'asc' },
        include: {
          trainee: { select: USER_SUMMARY_SELECT },
          trainer: { select: USER_SUMMARY_SELECT },
          vehicle: {
            select: {
              id: true,
              plateNo: true,
              make: true,
              model: true,
              licenseClass: true,
            },
          },
          yard: { select: { id: true, name: true } },
          attendanceRecord: true,
        },
      }),
      this.prisma.client.trainingSession.count({ where }),
    ]);

    return { data, total, limit, offset };
  }

  async getSessionById(
    sessionId: string,
    actorUserId: string,
    canViewAll: boolean,
  ) {
    const session = await this.prisma.client.trainingSession.findUnique({
      where: { id: sessionId },
      include: {
        trainee: { select: USER_SUMMARY_SELECT },
        trainer: { select: USER_SUMMARY_SELECT },
        vehicle: true,
        yard: true,
        attendanceRecord: true,
        rescheduleRequests: { orderBy: { createdAt: 'desc' } },
        schedulingHistory: { orderBy: { createdAt: 'desc' } },
        substitutionsFrom: { orderBy: { createdAt: 'desc' } },
      },
    });

    if (!session) {
      throw new NotFoundException(`Training session ${sessionId} not found`);
    }

    if (
      !canViewAll &&
      session.traineeUserId !== actorUserId &&
      session.trainerUserId !== actorUserId
    ) {
      throw new ForbiddenException(
        'You do not have access to this training session',
      );
    }

    return session;
  }

  async updateSession(
    sessionId: string,
    actorUserId: string,
    dto: UpdateTrainingSessionDto,
  ) {
    const updated = await this.prisma.client.$transaction(async (tx) => {
      const existing = await tx.trainingSession.findUnique({
        where: { id: sessionId },
      });
      if (!existing) {
        throw new NotFoundException(`Training session ${sessionId} not found`);
      }
      if (existing.status !== SessionStatus.SCHEDULED) {
        throw new ConflictException(
          `Only SCHEDULED sessions can be modified (current status: ${existing.status})`,
        );
      }

      const nextTrainer = dto.trainerUserId ?? existing.trainerUserId;
      const nextVehicle = dto.vehicleId ?? existing.vehicleId;
      const nextYard = dto.yardId ?? existing.yardId;
      const nextStart = dto.startAt ? new Date(dto.startAt) : existing.startAt;
      const nextEnd = dto.endAt
        ? new Date(dto.endAt)
        : dto.startAt
          ? this.resolveEndAt(nextStart)
          : existing.endAt;

      await this.validateSessionResourcesAndAvailability(tx, {
        traineeUserId: existing.traineeUserId,
        trainerUserId: nextTrainer,
        vehicleId: nextVehicle,
        yardId: nextYard,
        startAt: nextStart,
        endAt: nextEnd,
        excludeSessionId: sessionId,
      });

      const saved = await tx.trainingSession.update({
        where: { id: sessionId },
        data: {
          trainerUserId: nextTrainer,
          vehicleId: nextVehicle,
          yardId: nextYard,
          startAt: nextStart,
          endAt: nextEnd,
          ...(dto.notes !== undefined
            ? { notes: dto.notes.trim() || null }
            : {}),
        },
        include: {
          trainee: { select: USER_SUMMARY_SELECT },
          trainer: { select: USER_SUMMARY_SELECT },
          vehicle: {
            select: { id: true, plateNo: true, make: true, model: true },
          },
          yard: { select: { id: true, name: true } },
        },
      });

      await tx.attendanceRecord.updateMany({
        where: { sessionId },
        data: {
          trainerUserId: nextTrainer,
          scheduledStartAt: nextStart,
          scheduledEndAt: nextEnd,
        },
      });

      await tx.schedulingHistory.create({
        data: {
          sessionId,
          action: SchedulingHistoryAction.REASSIGNED,
          actorUserId,
          reason: dto.reason?.trim() ?? null,
          previousDataJson: {
            trainerUserId: existing.trainerUserId,
            vehicleId: existing.vehicleId,
            yardId: existing.yardId,
            startAt: existing.startAt.toISOString(),
            endAt: existing.endAt.toISOString(),
          },
          newDataJson: {
            trainerUserId: nextTrainer,
            vehicleId: nextVehicle,
            yardId: nextYard,
            startAt: nextStart.toISOString(),
            endAt: nextEnd.toISOString(),
          },
        },
      });

      return saved;
    });

    await Promise.all([
      this.safeNotify(
        updated.traineeUserId,
        actorUserId,
        'Training Schedule Updated',
        `Your training session ${updated.referenceId} has been updated to ${updated.startAt.toISOString()}.`,
        NotificationEntityType.SESSION,
        updated.id,
      ),
      this.safeNotify(
        updated.trainerUserId,
        actorUserId,
        'Training Assignment Updated',
        `Training session ${updated.referenceId} has been updated (${updated.startAt.toISOString()}).`,
        NotificationEntityType.SESSION,
        updated.id,
      ),
    ]);
    await this.notifyRegistrars(
      actorUserId,
      'Training Schedule Updated',
      `Session ${updated.referenceId} was updated to ${updated.startAt.toISOString()}.`,
      updated.id,
    );

    return updated;
  }

  async setTraineeAvailability(
    traineeProfileId: string,
    actorUserId: string,
    dto: SetTraineeAvailabilityDto,
    canManage: boolean,
  ) {
    const profile = await this.prisma.client.traineeProfile.findFirst({
      where: { id: traineeProfileId, deletedAt: null },
    });
    if (!profile) {
      throw new NotFoundException(
        `Trainee profile ${traineeProfileId} not found`,
      );
    }

    if (!canManage && profile.userId !== actorUserId) {
      throw new ForbiddenException(
        'You may only manage your own training availability',
      );
    }

    for (const w of dto.windows) {
      if (toMinutesOfDay(w.startTime) >= toMinutesOfDay(w.endTime)) {
        throw new BadRequestException(
          `Invalid availability window ${w.startTime}-${w.endTime}: startTime must precede endTime`,
        );
      }
    }

    return this.prisma.client.$transaction(async (tx) => {
      await tx.traineeAvailability.deleteMany({ where: { traineeProfileId } });

      if (dto.windows.length > 0) {
        await tx.traineeAvailability.createMany({
          data: dto.windows.map((w) => ({
            traineeProfileId,
            dayOfWeek: w.dayOfWeek,
            startTime: w.startTime,
            endTime: w.endTime,
            isAvailable: w.isAvailable ?? true,
            effectiveFrom: w.effectiveFrom
              ? new Date(w.effectiveFrom)
              : new Date(),
            effectiveUntil: w.effectiveUntil
              ? new Date(w.effectiveUntil)
              : null,
          })),
        });
      }

      return tx.traineeAvailability.findMany({
        where: { traineeProfileId },
        orderBy: [{ dayOfWeek: 'asc' }, { startTime: 'asc' }],
      });
    });
  }

  async getTraineeAvailability(
    traineeProfileId: string,
    actorUserId: string,
    canViewAll: boolean,
  ) {
    const profile = await this.prisma.client.traineeProfile.findFirst({
      where: { id: traineeProfileId, deletedAt: null },
    });
    if (!profile) {
      throw new NotFoundException(
        `Trainee profile ${traineeProfileId} not found`,
      );
    }
    if (!canViewAll && profile.userId !== actorUserId) {
      throw new ForbiddenException(
        'You may only view your own training availability',
      );
    }

    return this.prisma.client.traineeAvailability.findMany({
      where: { traineeProfileId },
      orderBy: [{ dayOfWeek: 'asc' }, { startTime: 'asc' }],
    });
  }

  async autoMatch(dto: AutoMatchQueryDto) {
    const startAt = new Date(dto.startAt);
    const endAt = this.resolveEndAt(startAt, dto.endAt);
    if (startAt >= endAt) {
      throw new BadRequestException('startAt must be earlier than endAt');
    }

    const [trainers, vehicles, yards, overlappingSessions, targetTrainee] =
      await Promise.all([
        this.prisma.client.trainerProfile.findMany({
          where: {
            deletedAt: null,
            isActive: true,
            isSafetyFlagged: false,
            ...(dto.branchId ? { branchId: dto.branchId } : {}),
            ...(dto.licenseClass ? { licenseClass: dto.licenseClass } : {}),
          },
          include: {
            user: { select: USER_SUMMARY_SELECT },
            availability: true,
            unavailability: {
              where: {
                isApproved: true,
                startAt: { lt: endAt },
                endAt: { gt: startAt },
              },
            },
            assignments: {
              where: { custodyStatus: 'ASSIGNED' },
              select: { vehicleId: true },
            },
          },
        }),
        this.prisma.client.vehicle.findMany({
          where: {
            deletedAt: null,
            status: VehicleStatus.ACTIVE,
            statusSubstate: VehicleSubstatus.AVAILABLE,
            ...(dto.branchId ? { branchId: dto.branchId } : {}),
            ...(dto.licenseClass ? { licenseClass: dto.licenseClass } : {}),
          },
        }),
        this.prisma.client.yard.findMany({
          where: {
            deletedAt: null,
            isActive: true,
            ...(dto.yardId ? { id: dto.yardId } : {}),
            ...(dto.branchId ? { branchId: dto.branchId } : {}),
          },
        }),
        this.prisma.client.trainingSession.findMany({
          where: {
            status: { in: ACTIVE_SESSION_STATUSES },
            startAt: { lt: endAt },
            endAt: { gt: startAt },
          },
          select: {
            trainerUserId: true,
            traineeUserId: true,
            vehicleId: true,
          },
        }),
        dto.traineeUserId
          ? this.prisma.client.traineeProfile.findFirst({
              where: { userId: dto.traineeUserId, deletedAt: null },
              include: {
                user: { select: USER_SUMMARY_SELECT },
                availability: true,
              },
            })
          : Promise.resolve(null),
      ]);

    const busyTrainerIds = new Set(
      overlappingSessions.map((s) => s.trainerUserId),
    );
    const busyVehicleIds = new Set(overlappingSessions.map((s) => s.vehicleId));
    const busyTraineeIds = new Set(
      overlappingSessions.map((s) => s.traineeUserId),
    );

    if (dto.traineeUserId) {
      if (!targetTrainee) {
        throw new NotFoundException(
          `Trainee profile for user ${dto.traineeUserId} not found`,
        );
      }
      if (busyTraineeIds.has(dto.traineeUserId)) {
        return {
          startAt,
          endAt,
          traineeAvailable: false,
          reason: 'Trainee already has an overlapping session',
          recommendations: [],
        };
      }
      if (
        !isWithinRecurringAvailability(
          targetTrainee.availability,
          startAt,
          endAt,
        )
      ) {
        return {
          startAt,
          endAt,
          traineeAvailable: false,
          reason: 'Trainee is unavailable during the requested slot',
          recommendations: [],
        };
      }
    }

    const now = new Date();
    const availableTrainers = trainers.filter(
      (t) =>
        !busyTrainerIds.has(t.userId) &&
        t.unavailability.length === 0 &&
        Boolean(t.licenseNumber) &&
        Boolean(t.licenseExpiresAt) &&
        Boolean(t.instructorPermitNo) &&
        Boolean(t.permitExpiresAt) &&
        (!t.licenseExpiresAt || t.licenseExpiresAt > now) &&
        (!t.permitExpiresAt || t.permitExpiresAt > now) &&
        isWithinRecurringAvailability(t.availability, startAt, endAt),
    );

    const availableVehicles = [];
    for (const vehicle of vehicles.filter((v) => !busyVehicleIds.has(v.id))) {
      if (this.fleet) {
        try {
          await this.fleet.assertSchedulable(vehicle.id);
        } catch {
          continue;
        }
      }
      availableVehicles.push(vehicle);
    }

    const recommendations: Array<{
      trainer: (typeof availableTrainers)[number]['user'];
      trainerProfileId: string;
      vehicle: (typeof availableVehicles)[number];
      yard: (typeof yards)[number] | null;
      score: number;
    }> = [];

    for (const trainer of availableTrainers) {
      const preferredVehicleIds = new Set(
        trainer.assignments.map((a) => a.vehicleId),
      );
      for (const vehicle of availableVehicles) {
        if (!preferredVehicleIds.has(vehicle.id)) {
          continue;
        }
        const yard =
          yards.find(
            (y) => y.branchId === (trainer.branchId ?? vehicle.branchId),
          ) ??
          yards[0] ??
          null;
        const score = preferredVehicleIds.has(vehicle.id) ? 100 : 75;
        recommendations.push({
          trainer: trainer.user,
          trainerProfileId: trainer.id,
          vehicle,
          yard,
          score,
        });
      }
    }

    recommendations.sort((a, b) => b.score - a.score);

    return {
      startAt,
      endAt,
      traineeAvailable: true,
      availableTrainersCount: availableTrainers.length,
      availableVehiclesCount: availableVehicles.length,
      recommendations: recommendations.slice(0, 20),
    };
  }

  async getAlternativeSlots(sessionId: string, days = 7) {
    const session = await this.prisma.client.trainingSession.findUnique({
      where: { id: sessionId },
    });
    if (!session) {
      throw new NotFoundException(`Training session ${sessionId} not found`);
    }

    const now = new Date();
    const startSearch = session.startAt > now ? session.startAt : now;
    const horizon = new Date(
      startSearch.getTime() + days * 24 * 60 * 60 * 1000,
    );

    const [trainerProfile, traineeProfile, existingSessions] =
      await Promise.all([
        this.prisma.client.trainerProfile.findFirst({
          where: { userId: session.trainerUserId, deletedAt: null },
          include: {
            availability: true,
            unavailability: {
              where: {
                isApproved: true,
                startAt: { lt: horizon },
                endAt: { gt: startSearch },
              },
            },
          },
        }),
        this.prisma.client.traineeProfile.findFirst({
          where: { userId: session.traineeUserId, deletedAt: null },
          include: { availability: true },
        }),
        this.prisma.client.trainingSession.findMany({
          where: {
            id: { not: sessionId },
            status: { in: ACTIVE_SESSION_STATUSES },
            startAt: { lt: horizon },
            endAt: { gt: startSearch },
            OR: [
              { trainerUserId: session.trainerUserId },
              { traineeUserId: session.traineeUserId },
              { vehicleId: session.vehicleId },
            ],
          },
          select: { startAt: true, endAt: true },
        }),
      ]);

    const slots: Array<{ startAt: Date; endAt: Date }> = [];
    const baseDay = new Date(
      Date.UTC(
        startSearch.getUTCFullYear(),
        startSearch.getUTCMonth(),
        startSearch.getUTCDate(),
        8,
        0,
        0,
      ),
    );

    for (let d = 0; d < days && slots.length < 15; d++) {
      for (let h = 8; h <= 16 && slots.length < 15; h++) {
        const slotStart = new Date(
          baseDay.getTime() +
            d * 24 * 60 * 60 * 1000 +
            (h - 8) * 60 * 60 * 1000,
        );
        const slotEnd = new Date(
          slotStart.getTime() + STANDARD_SESSION_DURATION_MINUTES * 60 * 1000,
        );
        if (slotStart <= now) continue;

        const hasConflict = existingSessions.some(
          (s) => s.startAt < slotEnd && s.endAt > slotStart,
        );
        if (hasConflict) continue;

        if (
          trainerProfile &&
          (!isWithinRecurringAvailability(
            trainerProfile.availability,
            slotStart,
            slotEnd,
          ) ||
            trainerProfile.unavailability.some(
              (u) => u.startAt < slotEnd && u.endAt > slotStart,
            ))
        ) {
          continue;
        }

        if (
          traineeProfile &&
          !isWithinRecurringAvailability(
            traineeProfile.availability,
            slotStart,
            slotEnd,
          )
        ) {
          continue;
        }

        slots.push({ startAt: slotStart, endAt: slotEnd });
      }
    }

    return { sessionId, alternativeSlots: slots };
  }

  async requestReschedule(
    sessionId: string,
    actorUserId: string,
    dto: CreateRescheduleRequestDto,
    canManage: boolean,
  ) {
    const session = await this.prisma.client.trainingSession.findUnique({
      where: { id: sessionId },
    });
    if (!session) {
      throw new NotFoundException(`Training session ${sessionId} not found`);
    }
    if (
      !canManage &&
      session.traineeUserId !== actorUserId &&
      session.trainerUserId !== actorUserId
    ) {
      throw new ForbiddenException(
        'You may only request rescheduling for your own sessions',
      );
    }
    if (session.status !== SessionStatus.SCHEDULED) {
      throw new ConflictException(
        `Cannot reschedule a session with status ${session.status}`,
      );
    }

    const requestedStartAt = new Date(dto.requestedStartAt);
    const requestedEndAt = this.resolveEndAt(
      requestedStartAt,
      dto.requestedEndAt,
    );
    if (requestedStartAt >= requestedEndAt) {
      throw new BadRequestException(
        'requestedStartAt must be earlier than requestedEndAt',
      );
    }

    const referenceId = await generateReferenceId(
      this.prisma.client,
      'sessionRescheduleRequest',
      RESCHEDULE_REQUEST_PREFIX,
    );

    const req = await this.prisma.client.$transaction(async (tx) => {
      const created = await tx.sessionRescheduleRequest.create({
        data: {
          referenceId,
          sessionId,
          requestedById: actorUserId,
          requestedStartAt,
          requestedEndAt,
          requestedTrainerUserId: dto.requestedTrainerUserId ?? null,
          requestedVehicleId: dto.requestedVehicleId ?? null,
          reason: dto.reason.trim(),
        },
      });

      await tx.schedulingHistory.create({
        data: {
          sessionId,
          action: SchedulingHistoryAction.RESCHEDULE_REQUESTED,
          actorUserId,
          reason: dto.reason.trim(),
          newDataJson: {
            rescheduleRequestId: created.id,
            requestedStartAt: requestedStartAt.toISOString(),
            requestedEndAt: requestedEndAt.toISOString(),
          },
        },
      });

      return created;
    });

    const otherPartyId =
      actorUserId === session.traineeUserId
        ? session.trainerUserId
        : session.traineeUserId;
    await this.safeNotify(
      otherPartyId,
      actorUserId,
      'Reschedule Requested',
      `A reschedule has been requested for session ${session.referenceId} to ${requestedStartAt.toISOString()}.`,
      NotificationEntityType.SESSION,
      session.id,
    );
    await this.notifyRegistrars(
      actorUserId,
      'Reschedule Requested',
      `A reschedule was requested for session ${session.referenceId}.`,
      session.id,
    );

    return req;
  }

  async listRescheduleRequests(actorUserId: string, canViewAll: boolean) {
    return this.prisma.client.sessionRescheduleRequest.findMany({
      where: canViewAll
        ? {}
        : {
            OR: [
              { requestedById: actorUserId },
              { session: { trainerUserId: actorUserId } },
              { session: { traineeUserId: actorUserId } },
            ],
          },
      orderBy: { createdAt: 'desc' },
      include: {
        session: {
          include: {
            trainee: { select: USER_SUMMARY_SELECT },
            trainer: { select: USER_SUMMARY_SELECT },
            vehicle: { select: { id: true, plateNo: true } },
          },
        },
        requestedBy: { select: USER_SUMMARY_SELECT },
        reviewedBy: { select: USER_SUMMARY_SELECT },
      },
    });
  }

  async decideRescheduleRequest(
    requestId: string,
    actorUserId: string,
    dto: DecideRescheduleRequestDto,
  ) {
    const result = await this.prisma.client.$transaction(async (tx) => {
      const req = await tx.sessionRescheduleRequest.findUnique({
        where: { id: requestId },
        include: { session: true },
      });
      if (!req) {
        throw new NotFoundException(
          `Reschedule request ${requestId} not found`,
        );
      }
      if (req.status !== RescheduleRequestStatus.PENDING) {
        throw new ConflictException(
          `Reschedule request is already ${req.status}`,
        );
      }

      if (dto.decision === RescheduleDecision.REJECTED) {
        const updatedReq = await tx.sessionRescheduleRequest.update({
          where: { id: requestId },
          data: {
            status: RescheduleRequestStatus.REJECTED,
            reviewedById: actorUserId,
            reviewedAt: new Date(),
            reviewNotes: dto.reviewNotes?.trim() ?? null,
          },
        });

        await tx.schedulingHistory.create({
          data: {
            sessionId: req.sessionId,
            action: SchedulingHistoryAction.RESCHEDULE_REJECTED,
            actorUserId,
            reason: dto.reviewNotes?.trim() ?? req.reason,
          },
        });

        return { request: updatedReq, session: req.session };
      }

      const nextTrainer =
        req.requestedTrainerUserId ?? req.session.trainerUserId;
      const nextVehicle = req.requestedVehicleId ?? req.session.vehicleId;

      await this.validateSessionResourcesAndAvailability(tx, {
        traineeUserId: req.session.traineeUserId,
        trainerUserId: nextTrainer,
        vehicleId: nextVehicle,
        yardId: req.session.yardId,
        startAt: req.requestedStartAt,
        endAt: req.requestedEndAt,
        excludeSessionId: req.sessionId,
      });

      const updatedSession = await tx.trainingSession.update({
        where: { id: req.sessionId },
        data: {
          trainerUserId: nextTrainer,
          vehicleId: nextVehicle,
          startAt: req.requestedStartAt,
          endAt: req.requestedEndAt,
        },
      });

      await tx.attendanceRecord.updateMany({
        where: { sessionId: req.sessionId },
        data: {
          trainerUserId: nextTrainer,
          scheduledStartAt: req.requestedStartAt,
          scheduledEndAt: req.requestedEndAt,
        },
      });

      const updatedReq = await tx.sessionRescheduleRequest.update({
        where: { id: requestId },
        data: {
          status: RescheduleRequestStatus.APPROVED,
          reviewedById: actorUserId,
          reviewedAt: new Date(),
          reviewNotes: dto.reviewNotes?.trim() ?? null,
        },
      });

      await tx.schedulingHistory.create({
        data: {
          sessionId: req.sessionId,
          action: SchedulingHistoryAction.RESCHEDULE_APPROVED,
          actorUserId,
          reason: dto.reviewNotes?.trim() ?? req.reason,
          previousDataJson: {
            trainerUserId: req.session.trainerUserId,
            vehicleId: req.session.vehicleId,
            startAt: req.session.startAt.toISOString(),
            endAt: req.session.endAt.toISOString(),
          },
          newDataJson: {
            trainerUserId: nextTrainer,
            vehicleId: nextVehicle,
            startAt: req.requestedStartAt.toISOString(),
            endAt: req.requestedEndAt.toISOString(),
          },
        },
      });

      return { request: updatedReq, session: updatedSession };
    });

    const verb =
      dto.decision === RescheduleDecision.APPROVED ? 'Approved' : 'Rejected';
    await Promise.all([
      this.safeNotify(
        result.session.traineeUserId,
        actorUserId,
        `Reschedule ${verb}`,
        `Reschedule request for session ${result.session.referenceId} was ${verb.toLowerCase()}.`,
        NotificationEntityType.SESSION,
        result.session.id,
      ),
      this.safeNotify(
        result.session.trainerUserId,
        actorUserId,
        `Reschedule ${verb}`,
        `Reschedule request for session ${result.session.referenceId} was ${verb.toLowerCase()}.`,
        NotificationEntityType.SESSION,
        result.session.id,
      ),
    ]);
    await this.notifyRegistrars(
      actorUserId,
      `Reschedule ${verb}`,
      `Reschedule request for session ${result.session.referenceId} was ${verb.toLowerCase()}.`,
      result.session.id,
    );

    return result;
  }

  async cancelSession(
    sessionId: string,
    actorUserId: string,
    dto: CancelSessionDto,
    canManage: boolean,
  ) {
    const cancelled = await this.prisma.client.$transaction(async (tx) => {
      const existing = await tx.trainingSession.findUnique({
        where: { id: sessionId },
      });
      if (!existing) {
        throw new NotFoundException(`Training session ${sessionId} not found`);
      }
      if (
        !canManage &&
        existing.traineeUserId !== actorUserId &&
        existing.trainerUserId !== actorUserId
      ) {
        throw new ForbiddenException(
          'You may only cancel your own training sessions',
        );
      }
      if (existing.status !== SessionStatus.SCHEDULED) {
        throw new ConflictException(
          `Only SCHEDULED sessions can be cancelled (current status: ${existing.status})`,
        );
      }

      const nextStatus = dto.weatherRelated
        ? SessionStatus.WEATHER_CANCELLED
        : SessionStatus.CANCELLED;

      const updated = await tx.trainingSession.update({
        where: { id: sessionId },
        data: {
          status: nextStatus,
          cancellationReason: dto.reason.trim(),
          cancelledAt: new Date(),
          cancelledById: actorUserId,
        },
      });

      await tx.schedulingHistory.create({
        data: {
          sessionId,
          action: SchedulingHistoryAction.CANCELLED,
          actorUserId,
          reason: dto.reason.trim(),
          previousDataJson: { status: existing.status },
          newDataJson: { status: nextStatus },
        },
      });

      return updated;
    });

    await Promise.all([
      this.safeNotify(
        cancelled.traineeUserId,
        actorUserId,
        'Training Session Cancelled',
        `Session ${cancelled.referenceId} was cancelled. Reason: ${dto.reason.trim()}`,
        NotificationEntityType.SESSION,
        cancelled.id,
      ),
      this.safeNotify(
        cancelled.trainerUserId,
        actorUserId,
        'Training Session Cancelled',
        `Session ${cancelled.referenceId} was cancelled. Reason: ${dto.reason.trim()}`,
        NotificationEntityType.SESSION,
        cancelled.id,
      ),
    ]);
    await this.notifyRegistrars(
      actorUserId,
      'Training Session Cancelled',
      `Session ${cancelled.referenceId} was cancelled. Reason: ${dto.reason.trim()}`,
      cancelled.id,
    );

    // Notify eligible waiting-list students about newly available slot
    const waitlistMatches = await this.prisma.client.waitlistEntry.findMany({
      where: {
        status: WaitlistOfferStatus.WAITING,
        ...(cancelled.branchId ? { branchId: cancelled.branchId } : {}),
        ...(cancelled.licenseClass
          ? { licenseClass: cancelled.licenseClass }
          : {}),
      },
      take: 5,
      orderBy: { createdAt: 'asc' },
    });

    await Promise.all(
      waitlistMatches.map(async (entry) => {
        await this.prisma.client.waitlistEntry.update({
          where: { id: entry.id },
          data: {
            status: WaitlistOfferStatus.OFFERED,
            offeredAt: new Date(),
            expiresAt: new Date(
              Date.now() + WAITLIST_OFFER_HOURS * 60 * 60 * 1000,
            ),
          },
        });
        await this.safeNotify(
          entry.traineeUserId,
          actorUserId,
          'Training Slot Available',
          `A practical training slot at ${cancelled.startAt.toISOString()} has opened up. Accept or decline the offer.`,
          NotificationEntityType.BOOKING,
          entry.id,
        );
      }),
    );

    return cancelled;
  }

  async joinWaitlist(
    actorUserId: string,
    dto: CreateWaitlistEntryDto,
    canManage = false,
  ) {
    const traineeUserId = dto.traineeUserId ?? actorUserId;
    if (!canManage && traineeUserId !== actorUserId) {
      throw new ForbiddenException(
        'You may only add yourself to the practical training waitlist',
      );
    }

    const trainee = await requireTrainee(this.prisma.client, traineeUserId);
    if (dto.enrollmentId) {
      await requireTraineeEnrollment(
        this.prisma.client,
        trainee.id,
        dto.enrollmentId,
      );
    }

    const referenceId = await generateReferenceId(
      this.prisma.client,
      'waitlistEntry',
      WAITLIST_ENTRY_PREFIX,
    );

    return this.prisma.client.waitlistEntry.create({
      data: {
        referenceId,
        slotId: dto.slotId ?? null,
        branchId: dto.branchId ?? null,
        licenseClass: dto.licenseClass ?? null,
        enrollmentId: dto.enrollmentId ?? null,
        traineeUserId,
        preferredStartAt: dto.preferredStartAt
          ? new Date(dto.preferredStartAt)
          : null,
        preferredEndAt: dto.preferredEndAt
          ? new Date(dto.preferredEndAt)
          : null,
        notes: dto.notes?.trim() ?? null,
        status: WaitlistOfferStatus.WAITING,
      },
    });
  }

  async listWaitlist(actorUserId: string, canViewAll: boolean) {
    return this.prisma.client.waitlistEntry.findMany({
      where: canViewAll ? {} : { traineeUserId: actorUserId },
      orderBy: { createdAt: 'asc' },
      include: {
        trainee: { select: USER_SUMMARY_SELECT },
        branch: { select: { id: true, name: true } },
      },
    });
  }

  async assignFromWaitlist(
    entryId: string,
    actorUserId: string,
    dto: AssignWaitlistDto,
  ) {
    const entry = await this.prisma.client.waitlistEntry.findUnique({
      where: { id: entryId },
    });
    if (!entry) {
      throw new NotFoundException(`Waitlist entry ${entryId} not found`);
    }
    if (
      entry.status !== WaitlistOfferStatus.WAITING &&
      entry.status !== WaitlistOfferStatus.OFFERED &&
      entry.status !== WaitlistOfferStatus.ACCEPTED
    ) {
      throw new ConflictException(`Waitlist entry is already ${entry.status}`);
    }
    if (entry.assignedSessionId) {
      throw new ConflictException(
        'Waitlist entry has already been assigned a training session',
      );
    }

    const session = await this.createSession(actorUserId, {
      traineeUserId: entry.traineeUserId,
      trainerUserId: dto.trainerUserId,
      vehicleId: dto.vehicleId,
      yardId: dto.yardId,
      branchId: entry.branchId ?? undefined,
      enrollmentId: entry.enrollmentId ?? undefined,
      licenseClass: entry.licenseClass ?? undefined,
      startAt: dto.startAt,
      endAt: dto.endAt,
      notes: entry.notes ?? undefined,
    });

    const updatedEntry = await this.prisma.client.waitlistEntry.update({
      where: { id: entryId },
      data: {
        status: WaitlistOfferStatus.ACCEPTED,
        assignedSessionId: session.id,
        offeredAt: entry.offeredAt ?? new Date(),
      },
    });

    return { waitlistEntry: updatedEntry, session };
  }

  async acceptWaitlistOffer(entryId: string, actorUserId: string) {
    const entry = await this.prisma.client.waitlistEntry.findUnique({
      where: { id: entryId },
    });
    if (!entry) {
      throw new NotFoundException(`Waitlist entry ${entryId} not found`);
    }
    if (entry.traineeUserId !== actorUserId) {
      throw new ForbiddenException(
        'You may only accept your own waitlist offer',
      );
    }
    if (entry.status !== WaitlistOfferStatus.OFFERED) {
      throw new ConflictException('Waitlist offer is not available to accept');
    }
    if (entry.expiresAt && entry.expiresAt.getTime() < Date.now()) {
      await this.prisma.client.waitlistEntry.update({
        where: { id: entryId },
        data: { status: WaitlistOfferStatus.EXPIRED },
      });
      throw new ConflictException('Waitlist offer has expired');
    }
    const updated = await this.prisma.client.waitlistEntry.update({
      where: { id: entryId },
      data: { status: WaitlistOfferStatus.ACCEPTED },
    });
    await this.notifyRegistrars(
      actorUserId,
      'Waitlist offer accepted',
      `A student accepted waitlist offer ${entry.referenceId}. Assign a practical session.`,
      entry.id,
    );
    return updated;
  }

  async declineWaitlistOffer(entryId: string, actorUserId: string) {
    const entry = await this.prisma.client.waitlistEntry.findUnique({
      where: { id: entryId },
    });
    if (!entry) {
      throw new NotFoundException(`Waitlist entry ${entryId} not found`);
    }
    if (entry.traineeUserId !== actorUserId) {
      throw new ForbiddenException(
        'You may only decline your own waitlist offer',
      );
    }
    if (entry.status !== WaitlistOfferStatus.OFFERED) {
      throw new ConflictException('Waitlist offer is not available to decline');
    }
    return this.prisma.client.waitlistEntry.update({
      where: { id: entryId },
      data: { status: WaitlistOfferStatus.WAITING, offeredAt: null },
    });
  }

  async suggestReplacementVehicles(sessionId: string) {
    const session = await this.prisma.client.trainingSession.findUnique({
      where: { id: sessionId },
      include: { vehicle: true },
    });
    if (!session) {
      throw new NotFoundException(`Training session ${sessionId} not found`);
    }

    const [candidates, busyVehicles] = await Promise.all([
      this.prisma.client.vehicle.findMany({
        where: {
          id: { not: session.vehicleId },
          deletedAt: null,
          status: VehicleStatus.ACTIVE,
          statusSubstate: VehicleSubstatus.AVAILABLE,
          ...(session.branchId ? { branchId: session.branchId } : {}),
          licenseClass: session.vehicle.licenseClass,
        },
      }),
      this.prisma.client.trainingSession.findMany({
        where: {
          id: { not: sessionId },
          status: { in: ACTIVE_SESSION_STATUSES },
          startAt: { lt: session.endAt },
          endAt: { gt: session.startAt },
        },
        select: { vehicleId: true },
      }),
    ]);

    const busySet = new Set(busyVehicles.map((b) => b.vehicleId));
    const free = candidates.filter((c) => !busySet.has(c.id));
    const availableReplacements = [];
    for (const candidate of free) {
      if (this.fleet) {
        try {
          await this.fleet.assertSchedulable(candidate.id);
          availableReplacements.push(candidate);
        } catch {
          // Skip vehicles blocked by documents, maintenance, or accidents.
        }
      } else {
        availableReplacements.push(candidate);
      }
    }
    return {
      sessionId,
      originalVehicleId: session.vehicleId,
      availableReplacements,
    };
  }

  async replaceVehicle(
    sessionId: string,
    actorUserId: string,
    dto: ReplaceVehicleDto,
  ) {
    const result = await this.prisma.client.$transaction(async (tx) => {
      const existing = await tx.trainingSession.findUnique({
        where: { id: sessionId },
      });
      if (!existing) {
        throw new NotFoundException(`Training session ${sessionId} not found`);
      }
      if (existing.status !== SessionStatus.SCHEDULED) {
        throw new ConflictException(
          `Cannot replace vehicle for session with status ${existing.status}`,
        );
      }
      if (existing.vehicleId === dto.replacementVehicleId) {
        throw new BadRequestException(
          'Replacement vehicle must be different from the current vehicle',
        );
      }

      await this.validateSessionResourcesAndAvailability(tx, {
        traineeUserId: existing.traineeUserId,
        trainerUserId: existing.trainerUserId,
        vehicleId: dto.replacementVehicleId,
        yardId: existing.yardId,
        startAt: existing.startAt,
        endAt: existing.endAt,
        excludeSessionId: sessionId,
      });

      const subRef = await generateReferenceId(
        tx as unknown as typeof this.prisma.client,
        'sessionSubstitution',
        SESSION_SUBSTITUTION_PREFIX,
      );

      const substitution = await tx.sessionSubstitution.create({
        data: {
          referenceId: subRef,
          originalSessionId: sessionId,
          originalVehicleId: existing.vehicleId,
          replacementVehicleId: dto.replacementVehicleId,
          reason: dto.reason.trim(),
          performedById: actorUserId,
        },
      });

      const updatedSession = await tx.trainingSession.update({
        where: { id: sessionId },
        data: { vehicleId: dto.replacementVehicleId },
        include: {
          vehicle: {
            select: { id: true, plateNo: true, make: true, model: true },
          },
        },
      });

      await tx.schedulingHistory.create({
        data: {
          sessionId,
          action: SchedulingHistoryAction.VEHICLE_REPLACED,
          actorUserId,
          reason: dto.reason.trim(),
          previousDataJson: { vehicleId: existing.vehicleId },
          newDataJson: { vehicleId: dto.replacementVehicleId },
        },
      });

      return { session: updatedSession, substitution };
    });

    await Promise.all([
      this.safeNotify(
        result.session.traineeUserId,
        actorUserId,
        'Training Vehicle Replaced',
        `Vehicle for session ${result.session.referenceId} has been replaced with ${result.session.vehicle.plateNo}.`,
        NotificationEntityType.VEHICLE,
        result.session.vehicleId,
      ),
      this.safeNotify(
        result.session.trainerUserId,
        actorUserId,
        'Training Vehicle Replaced',
        `Vehicle for session ${result.session.referenceId} has been replaced with ${result.session.vehicle.plateNo}.`,
        NotificationEntityType.VEHICLE,
        result.session.vehicleId,
      ),
    ]);
    await this.notifyRegistrars(
      actorUserId,
      'Training Vehicle Replaced',
      `Vehicle for session ${result.session.referenceId} has been replaced.`,
      result.session.id,
    );

    return result;
  }

  async getSessionHistory(sessionId: string) {
    const session = await this.prisma.client.trainingSession.findUnique({
      where: { id: sessionId },
      select: { id: true, referenceId: true },
    });
    if (!session) {
      throw new NotFoundException(`Training session ${sessionId} not found`);
    }

    const [history, substitutions] = await Promise.all([
      this.prisma.client.schedulingHistory.findMany({
        where: { sessionId },
        orderBy: { createdAt: 'desc' },
        include: { actor: { select: USER_SUMMARY_SELECT } },
      }),
      this.prisma.client.sessionSubstitution.findMany({
        where: { originalSessionId: sessionId },
        orderBy: { createdAt: 'desc' },
        include: {
          originalVehicle: { select: { id: true, plateNo: true } },
          replacementVehicle: { select: { id: true, plateNo: true } },
          performedBy: { select: USER_SUMMARY_SELECT },
        },
      }),
    ]);

    return { session, history, substitutions };
  }

  async getUtilizationReport(from?: string, to?: string, branchId?: string) {
    const dateFilter: Prisma.DateTimeFilter = {};
    if (from) dateFilter.gte = new Date(from);
    if (to) dateFilter.lte = new Date(to);

    const where: Prisma.TrainingSessionWhereInput = {
      ...(branchId ? { branchId } : {}),
      ...(from || to ? { startAt: dateFilter } : {}),
    };

    const [sessions, totalActiveTrainers, totalActiveVehicles] =
      await Promise.all([
        this.prisma.client.trainingSession.findMany({
          where,
          select: {
            status: true,
            trainerUserId: true,
            vehicleId: true,
            startAt: true,
            endAt: true,
          },
        }),
        this.prisma.client.trainerProfile.count({
          where: {
            deletedAt: null,
            isActive: true,
            ...(branchId ? { branchId } : {}),
          },
        }),
        this.prisma.client.vehicle.count({
          where: {
            deletedAt: null,
            status: VehicleStatus.ACTIVE,
            ...(branchId ? { branchId } : {}),
          },
        }),
      ]);

    const statusCounts: Record<string, number> = {};
    const activeTrainersUsed = new Set<string>();
    const activeVehiclesUsed = new Set<string>();
    let totalMinutes = 0;

    for (const s of sessions) {
      statusCounts[s.status] = (statusCounts[s.status] ?? 0) + 1;
      activeTrainersUsed.add(s.trainerUserId);
      activeVehiclesUsed.add(s.vehicleId);
      totalMinutes += Math.max(
        0,
        Math.round((s.endAt.getTime() - s.startAt.getTime()) / 60000),
      );
    }

    return {
      totalSessions: sessions.length,
      totalScheduledHours: Number((totalMinutes / 60).toFixed(2)),
      statusBreakdown: statusCounts,
      totalActiveTrainers,
      utilizedTrainers: activeTrainersUsed.size,
      totalActiveVehicles,
      utilizedVehicles: activeVehiclesUsed.size,
    };
  }
}
