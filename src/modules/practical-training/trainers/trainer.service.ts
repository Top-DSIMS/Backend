import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  CustodyStatus,
  DocumentVerificationStatus,
  DsimsOperationalRole,
  Prisma,
  Role,
  SessionStatus,
  TrainerUnavailabilityType,
  UserStatus,
} from '../../../../prisma/generated/client';
import { assertAdmin } from '../../../common/utils/assert-admin.util';
import { PrismaService } from '../../../prisma/prisma.service';
import { generateReferenceId } from '../../../utils/reference-id';
import { toMinutesOfDay } from '../shared/availability.helper';
import {
  ASSET_ASSIGNMENT_PREFIX,
  TRAINER_DOC_PREFIX,
  TRAINER_PROFILE_PREFIX,
} from '../shared/practical-training.constants';
import { CreateTrainerDto } from './dto/create-trainer.dto';
import { ListTrainersQueryDto } from './dto/list-trainers-query.dto';
import {
  CreateTrainerUnavailabilityDto,
  SetTrainerAvailabilityDto,
} from './dto/trainer-availability.dto';
import {
  CreateTrainerDocumentDto,
  VerifyTrainerDocumentDto,
} from './dto/trainer-document.dto';
import {
  AssignTrainerVehicleDto,
  TrainerPerformanceQueryDto,
} from './dto/trainer-vehicle.dto';
import { NO_RATINGS, summarizeTrainerRatings } from './trainer-rating.util';
import { UpdateTrainerDto } from './dto/update-trainer.dto';
import { FleetService } from '../../fleet/fleet.service';

const TRAINER_USER_SELECT = {
  id: true,
  referenceId: true,
  name: true,
  firstName: true,
  lastName: true,
  email: true,
  phoneNumber: true,
  avatar: true,
  status: true,
} as const;

@Injectable()
export class TrainerService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly fleet?: FleetService,
  ) {}

  async registerTrainer(
    dto: CreateTrainerDto,
    actor: { role?: string | null },
  ) {
    if (!dto.userId) assertAdmin(actor, 'create a new trainer account');
    if (!dto.userId && (!dto.email || !dto.firstName || !dto.lastName)) {
      throw new BadRequestException(
        'Provide either userId or email, firstName, and lastName',
      );
    }
    if (
      !dto.licenseNumber ||
      !dto.licenseExpiresAt ||
      !dto.instructorPermitNo ||
      !dto.permitExpiresAt
    ) {
      throw new BadRequestException(
        'Trainer driving license number, license expiry, instructor permit number, and permit expiry are required',
      );
    }

    if (dto.branchId) {
      const branch = await this.prisma.client.branch.findFirst({
        where: { id: dto.branchId, deletedAt: null },
        select: { id: true },
      });
      if (!branch) {
        throw new NotFoundException(`Branch ${dto.branchId} not found`);
      }
    }

    return this.prisma.client.$transaction(async (tx) => {
      let targetUserId = dto.userId;

      if (targetUserId) {
        const existingUser = await tx.user.findFirst({
          where: { id: targetUserId, deletedAt: null },
          select: { id: true },
        });
        if (!existingUser) {
          throw new NotFoundException(`User ${targetUserId} not found`);
        }

        const existingProfile = await tx.trainerProfile.findFirst({
          where: { userId: targetUserId, deletedAt: null },
          select: { id: true },
        });
        if (existingProfile) {
          throw new ConflictException(
            'User already has an active trainer profile',
          );
        }
      } else {
        const emailLower = dto.email!.trim().toLowerCase();
        const existingEmail = await tx.user.findUnique({
          where: { email: emailLower },
          select: { id: true },
        });
        if (existingEmail) {
          throw new ConflictException(
            `A user with email ${emailLower} already exists`,
          );
        }

        const trainerBundle = await tx.authorityBundle.findUnique({
          where: { name: 'TRAINER' },
          select: { id: true },
        });

        const userRef = await generateReferenceId(
          tx as unknown as typeof this.prisma.client,
          'user',
          'USR',
        );

        const createdUser = await tx.user.create({
          data: {
            referenceId: userRef,
            email: emailLower,
            name: `${dto.firstName!.trim()} ${dto.lastName!.trim()}`,
            firstName: dto.firstName!.trim(),
            lastName: dto.lastName!.trim(),
            phoneNumber: dto.phoneNumber?.trim() || null,
            role: Role.USER,
            status: UserStatus.ACTIVE,
            isEmailVerified: true,
            authorityBundleId: trainerBundle?.id ?? null,
          },
          select: { id: true },
        });
        targetUserId = createdUser.id;
      }

      if (dto.branchId) {
        await tx.branchMembership.upsert({
          where: {
            branchId_userId_role: {
              branchId: dto.branchId,
              userId: targetUserId,
              role: DsimsOperationalRole.TRAINER,
            },
          },
          update: { isActive: true },
          create: {
            branchId: dto.branchId,
            userId: targetUserId,
            role: DsimsOperationalRole.TRAINER,
            isPrimary: true,
            isActive: true,
          },
        });
      }

      const profileRef = await generateReferenceId(
        tx as unknown as typeof this.prisma.client,
        'trainerProfile',
        TRAINER_PROFILE_PREFIX,
      );

      // `userId` is unique, so someone who was removed earlier gets the same
      // profile back with the new details instead of a second one.
      const removed = await tx.trainerProfile.findFirst({
        where: { userId: targetUserId, deletedAt: { not: null } },
        select: { id: true, referenceId: true },
      });
      const details = {
        branchId: dto.branchId ?? null,
        licenseClass: dto.licenseClass ?? null,
        licenseNumber: dto.licenseNumber?.trim() ?? null,
        licenseCategory: dto.licenseCategory ?? null,
        licenseExpiresAt: dto.licenseExpiresAt
          ? new Date(dto.licenseExpiresAt)
          : null,
        instructorPermitNo: dto.instructorPermitNo?.trim() ?? null,
        permitExpiresAt: dto.permitExpiresAt
          ? new Date(dto.permitExpiresAt)
          : null,
        qualifications: dto.qualifications?.trim() ?? null,
        employmentType: dto.employmentType?.trim() ?? null,
        hireDate: dto.hireDate ? new Date(dto.hireDate) : null,
        preferredLanguage: dto.preferredLanguage ?? 'en',
        isActive: dto.isActive ?? true,
      };
      const include = {
        user: { select: TRAINER_USER_SELECT },
        branch: { select: { id: true, name: true, code: true } },
      } satisfies Prisma.TrainerProfileInclude;
      if (removed) {
        return tx.trainerProfile.update({
          where: { id: removed.id },
          data: { ...details, deletedAt: null },
          include,
        });
      }
      return tx.trainerProfile.create({
        data: { ...details, referenceId: profileRef, userId: targetUserId },
        include,
      });
    });
  }

  /**
   * Removes a trainer from the roster. History (sessions, attendance, safety
   * reviews) stays; upcoming work and vehicles must be handed over first.
   */
  async removeTrainer(trainerProfileId: string) {
    return this.prisma.client.$transaction(async (tx) => {
      const trainer = await tx.trainerProfile.findFirst({
        where: { id: trainerProfileId, deletedAt: null },
        select: { id: true, userId: true },
      });
      if (!trainer) {
        throw new NotFoundException(`Trainer ${trainerProfileId} not found`);
      }
      const upcoming = await tx.trainingSession.count({
        where: {
          trainerUserId: trainer.userId,
          OR: [
            { status: SessionStatus.CHECKED_IN },
            { status: SessionStatus.SCHEDULED, endAt: { gte: new Date() } },
          ],
        },
      });
      if (upcoming > 0) {
        throw new ConflictException(
          `Trainer still has ${upcoming} upcoming or running session(s). Reassign or cancel them first.`,
        );
      }
      const vehicles = await tx.assetDriverAssignment.count({
        where: {
          trainerProfileId: trainer.id,
          custodyStatus: CustodyStatus.ASSIGNED,
        },
      });
      if (vehicles > 0) {
        throw new ConflictException(
          'Trainer still holds an assigned vehicle. Return it first.',
        );
      }
      await tx.trainerProfile.update({
        where: { id: trainer.id },
        data: { deletedAt: new Date(), isActive: false },
      });
      await tx.branchMembership.updateMany({
        where: { userId: trainer.userId, role: DsimsOperationalRole.TRAINER },
        data: { isActive: false },
      });
      return { id: trainer.id, deleted: true };
    });
  }

  /** `withRatings` only for roles that may see trainer ratings. */
  async listTrainers(query: ListTrainersQueryDto, withRatings = false) {
    const limit = Math.min(query.limit ?? 20, 100);
    const offset = query.offset ?? 0;

    const where: Prisma.TrainerProfileWhereInput = {
      deletedAt: null,
      ...(query.branchId ? { branchId: query.branchId } : {}),
      ...(query.licenseClass ? { licenseClass: query.licenseClass } : {}),
      ...(query.isActive !== undefined ? { isActive: query.isActive } : {}),
      ...(query.isSafetyFlagged !== undefined
        ? { isSafetyFlagged: query.isSafetyFlagged }
        : {}),
      ...(query.search
        ? {
            OR: [
              {
                referenceId: {
                  contains: query.search,
                  mode: 'insensitive',
                },
              },
              {
                licenseNumber: {
                  contains: query.search,
                  mode: 'insensitive',
                },
              },
              {
                user: {
                  OR: [
                    { name: { contains: query.search, mode: 'insensitive' } },
                    { email: { contains: query.search, mode: 'insensitive' } },
                  ],
                },
              },
            ],
          }
        : {}),
    };

    const [data, total] = await Promise.all([
      this.prisma.client.trainerProfile.findMany({
        where,
        take: limit,
        skip: offset,
        orderBy: { createdAt: 'desc' },
        include: {
          user: { select: TRAINER_USER_SELECT },
          branch: { select: { id: true, name: true, code: true } },
          assignments: {
            where: { custodyStatus: CustodyStatus.ASSIGNED },
            include: {
              vehicle: {
                select: {
                  id: true,
                  plateNo: true,
                  make: true,
                  model: true,
                  licenseClass: true,
                  status: true,
                  statusSubstate: true,
                },
              },
            },
          },
        },
      }),
      this.prisma.client.trainerProfile.count({ where }),
    ]);

    if (!withRatings) return { data, total, limit, offset };
    const ratings = await summarizeTrainerRatings(
      this.prisma.client,
      data.map((trainer) => trainer.userId),
    );
    return {
      data: data.map((trainer) => ({
        ...trainer,
        ...(ratings.get(trainer.userId) ?? NO_RATINGS),
      })),
      total,
      limit,
      offset,
    };
  }

  async getTrainerById(
    trainerProfileId: string,
    actorUserId: string,
    canViewAll: boolean,
  ) {
    const profile = await this.prisma.client.trainerProfile.findFirst({
      where: { id: trainerProfileId, deletedAt: null },
      include: {
        user: { select: TRAINER_USER_SELECT },
        branch: { select: { id: true, name: true, code: true } },
        availability: { orderBy: [{ dayOfWeek: 'asc' }, { startTime: 'asc' }] },
        unavailability: { orderBy: { startAt: 'asc' } },
        documents: {
          where: { deletedAt: null },
          orderBy: { createdAt: 'desc' },
        },
        assignments: {
          where: { custodyStatus: CustodyStatus.ASSIGNED },
          include: {
            vehicle: {
              select: {
                id: true,
                plateNo: true,
                make: true,
                model: true,
                licenseClass: true,
                status: true,
                statusSubstate: true,
              },
            },
          },
        },
      },
    });

    if (!profile) {
      throw new NotFoundException(`Trainer ${trainerProfileId} not found`);
    }

    if (!canViewAll && profile.userId !== actorUserId) {
      throw new ForbiddenException(
        'You may only view your own trainer profile',
      );
    }

    const sessions = await this.prisma.client.trainingSession.findMany({
      where: { trainerUserId: profile.userId },
      select: {
        trainee: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
            referenceId: true,
          },
        },
      },
    });
    const assignedStudentsMap = new Map<
      string,
      (typeof sessions)[number]['trainee']
    >();
    for (const session of sessions) {
      if (!assignedStudentsMap.has(session.trainee.id)) {
        assignedStudentsMap.set(session.trainee.id, session.trainee);
      }
    }

    return {
      ...profile,
      assignedStudents: Array.from(assignedStudentsMap.values()),
    };
  }

  async getMyTrainerProfile(actorUserId: string) {
    const profile = await this.prisma.client.trainerProfile.findFirst({
      where: { userId: actorUserId, deletedAt: null },
      include: {
        user: { select: TRAINER_USER_SELECT },
        branch: { select: { id: true, name: true, code: true } },
        availability: { orderBy: [{ dayOfWeek: 'asc' }, { startTime: 'asc' }] },
        unavailability: { orderBy: { startAt: 'asc' } },
        documents: {
          where: { deletedAt: null },
          orderBy: { createdAt: 'desc' },
        },
        assignments: {
          where: { custodyStatus: CustodyStatus.ASSIGNED },
          include: {
            vehicle: {
              select: {
                id: true,
                plateNo: true,
                make: true,
                model: true,
                licenseClass: true,
                status: true,
                statusSubstate: true,
              },
            },
          },
        },
      },
    });

    if (!profile) {
      throw new NotFoundException(
        'Trainer profile not found for authenticated user',
      );
    }

    return profile;
  }

  async updateTrainer(
    trainerProfileId: string,
    actorUserId: string,
    dto: UpdateTrainerDto,
    canManage: boolean,
  ) {
    const existing = await this.prisma.client.trainerProfile.findFirst({
      where: { id: trainerProfileId, deletedAt: null },
    });
    if (!existing) {
      throw new NotFoundException(`Trainer ${trainerProfileId} not found`);
    }

    if (!canManage && existing.userId !== actorUserId) {
      throw new ForbiddenException(
        'You may only update your own trainer profile',
      );
    }

    // Trainers without administrative privileges can only update self-service contact/language fields
    const privilegedFieldsProvided =
      dto.branchId !== undefined ||
      dto.licenseClass !== undefined ||
      dto.licenseNumber !== undefined ||
      dto.licenseCategory !== undefined ||
      dto.licenseExpiresAt !== undefined ||
      dto.instructorPermitNo !== undefined ||
      dto.permitExpiresAt !== undefined ||
      dto.qualifications !== undefined ||
      dto.employmentType !== undefined ||
      dto.hireDate !== undefined ||
      dto.isActive !== undefined;

    if (!canManage && privilegedFieldsProvided) {
      throw new ForbiddenException(
        'Only registrars or administrators may update license, employment, or status fields',
      );
    }

    return this.prisma.client.$transaction(async (tx) => {
      if (dto.phoneNumber !== undefined) {
        await tx.user.update({
          where: { id: existing.userId },
          data: { phoneNumber: dto.phoneNumber.trim() || null },
        });
      }

      return tx.trainerProfile.update({
        where: { id: trainerProfileId },
        data: {
          ...(dto.branchId !== undefined ? { branchId: dto.branchId } : {}),
          ...(dto.licenseClass !== undefined
            ? { licenseClass: dto.licenseClass }
            : {}),
          ...(dto.licenseNumber !== undefined
            ? { licenseNumber: dto.licenseNumber.trim() || null }
            : {}),
          ...(dto.licenseCategory !== undefined
            ? { licenseCategory: dto.licenseCategory }
            : {}),
          ...(dto.licenseExpiresAt !== undefined
            ? {
                licenseExpiresAt: dto.licenseExpiresAt
                  ? new Date(dto.licenseExpiresAt)
                  : null,
              }
            : {}),
          ...(dto.instructorPermitNo !== undefined
            ? { instructorPermitNo: dto.instructorPermitNo.trim() || null }
            : {}),
          ...(dto.permitExpiresAt !== undefined
            ? {
                permitExpiresAt: dto.permitExpiresAt
                  ? new Date(dto.permitExpiresAt)
                  : null,
              }
            : {}),
          ...(dto.qualifications !== undefined
            ? { qualifications: dto.qualifications.trim() || null }
            : {}),
          ...(dto.employmentType !== undefined
            ? { employmentType: dto.employmentType.trim() || null }
            : {}),
          ...(dto.hireDate !== undefined
            ? { hireDate: dto.hireDate ? new Date(dto.hireDate) : null }
            : {}),
          ...(dto.preferredLanguage !== undefined
            ? { preferredLanguage: dto.preferredLanguage }
            : {}),
          ...(dto.isActive !== undefined ? { isActive: dto.isActive } : {}),
        },
        include: {
          user: { select: TRAINER_USER_SELECT },
          branch: { select: { id: true, name: true, code: true } },
        },
      });
    });
  }

  async addDocument(
    trainerProfileId: string,
    actorUserId: string,
    dto: CreateTrainerDocumentDto,
    canManage: boolean,
  ) {
    const trainer = await this.prisma.client.trainerProfile.findFirst({
      where: { id: trainerProfileId, deletedAt: null },
    });
    if (!trainer) {
      throw new NotFoundException(`Trainer ${trainerProfileId} not found`);
    }

    if (!canManage && trainer.userId !== actorUserId) {
      throw new ForbiddenException(
        'You may only upload documents for your own trainer profile',
      );
    }

    const referenceId = await generateReferenceId(
      this.prisma.client,
      'trainerDocument',
      TRAINER_DOC_PREFIX,
    );

    return this.prisma.client.trainerDocument.create({
      data: {
        referenceId,
        trainerProfileId,
        documentId: dto.documentId ?? null,
        documentType: dto.documentType,
        title: dto.title.trim(),
        number: dto.number?.trim() ?? null,
        issuedAt: dto.issuedAt ? new Date(dto.issuedAt) : null,
        expiresAt: dto.expiresAt ? new Date(dto.expiresAt) : null,
        fileUrl: dto.fileUrl?.trim() ?? null,
        notes: dto.notes?.trim() ?? null,
      },
    });
  }

  async listDocuments(
    trainerProfileId: string,
    actorUserId: string,
    canViewAll: boolean,
  ) {
    const trainer = await this.prisma.client.trainerProfile.findFirst({
      where: { id: trainerProfileId, deletedAt: null },
    });
    if (!trainer) {
      throw new NotFoundException(`Trainer ${trainerProfileId} not found`);
    }

    if (!canViewAll && trainer.userId !== actorUserId) {
      throw new ForbiddenException(
        'You may only view your own trainer documents',
      );
    }

    return this.prisma.client.trainerDocument.findMany({
      where: { trainerProfileId, deletedAt: null },
      orderBy: { createdAt: 'desc' },
    });
  }

  async verifyDocument(
    documentId: string,
    actorUserId: string,
    dto: VerifyTrainerDocumentDto,
  ) {
    const doc = await this.prisma.client.trainerDocument.findFirst({
      where: { id: documentId, deletedAt: null },
    });
    if (!doc) {
      throw new NotFoundException(`Trainer document ${documentId} not found`);
    }

    if (
      dto.status === DocumentVerificationStatus.REJECTED &&
      !dto.rejectionReason?.trim()
    ) {
      throw new BadRequestException(
        'rejectionReason is required when rejecting a document',
      );
    }

    return this.prisma.client.trainerDocument.update({
      where: { id: documentId },
      data: {
        verificationStatus: dto.status,
        verifiedById: actorUserId,
        verifiedAt: new Date(),
        rejectionReason:
          dto.status === DocumentVerificationStatus.REJECTED
            ? dto.rejectionReason!.trim()
            : null,
      },
    });
  }

  async getExpiringDocuments(days = 30) {
    const now = new Date();
    const horizon = new Date(now.getTime() + days * 24 * 60 * 60 * 1000);

    const [documents, trainersWithExpiringLicense] = await Promise.all([
      this.prisma.client.trainerDocument.findMany({
        where: {
          deletedAt: null,
          expiresAt: { not: null, lte: horizon },
        },
        include: {
          trainerProfile: {
            include: { user: { select: TRAINER_USER_SELECT } },
          },
        },
        orderBy: { expiresAt: 'asc' },
      }),
      this.prisma.client.trainerProfile.findMany({
        where: {
          deletedAt: null,
          isActive: true,
          OR: [
            { licenseExpiresAt: { not: null, lte: horizon } },
            { permitExpiresAt: { not: null, lte: horizon } },
          ],
        },
        include: { user: { select: TRAINER_USER_SELECT } },
      }),
    ]);

    return {
      horizonDate: horizon,
      expiringDocuments: documents,
      trainersWithExpiringCredentials: trainersWithExpiringLicense,
    };
  }

  async setAvailability(
    trainerProfileId: string,
    actorUserId: string,
    dto: SetTrainerAvailabilityDto,
    canManage: boolean,
  ) {
    const trainer = await this.prisma.client.trainerProfile.findFirst({
      where: { id: trainerProfileId, deletedAt: null },
    });
    if (!trainer) {
      throw new NotFoundException(`Trainer ${trainerProfileId} not found`);
    }

    if (!canManage && trainer.userId !== actorUserId) {
      throw new ForbiddenException('You may only manage your own availability');
    }

    for (const w of dto.windows) {
      if (toMinutesOfDay(w.startTime) >= toMinutesOfDay(w.endTime)) {
        throw new BadRequestException(
          `Invalid availability window ${w.startTime}-${w.endTime}: startTime must precede endTime`,
        );
      }
    }

    return this.prisma.client.$transaction(async (tx) => {
      await tx.trainerAvailability.deleteMany({
        where: { trainerProfileId },
      });

      if (dto.windows.length > 0) {
        await tx.trainerAvailability.createMany({
          data: dto.windows.map((w) => ({
            trainerProfileId,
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

      return tx.trainerAvailability.findMany({
        where: { trainerProfileId },
        orderBy: [{ dayOfWeek: 'asc' }, { startTime: 'asc' }],
      });
    });
  }

  async getAvailability(trainerProfileId: string) {
    const trainer = await this.prisma.client.trainerProfile.findFirst({
      where: { id: trainerProfileId, deletedAt: null },
    });
    if (!trainer) {
      throw new NotFoundException(`Trainer ${trainerProfileId} not found`);
    }

    const [windows, unavailablePeriods] = await Promise.all([
      this.prisma.client.trainerAvailability.findMany({
        where: { trainerProfileId },
        orderBy: [{ dayOfWeek: 'asc' }, { startTime: 'asc' }],
      }),
      this.prisma.client.trainerUnavailablePeriod.findMany({
        where: { trainerProfileId },
        orderBy: { startAt: 'asc' },
      }),
    ]);

    return { windows, unavailablePeriods };
  }

  async addUnavailablePeriod(
    trainerProfileId: string,
    actorUserId: string,
    dto: CreateTrainerUnavailabilityDto,
    canManage: boolean,
  ) {
    const trainer = await this.prisma.client.trainerProfile.findFirst({
      where: { id: trainerProfileId, deletedAt: null },
    });
    if (!trainer) {
      throw new NotFoundException(`Trainer ${trainerProfileId} not found`);
    }

    if (!canManage && trainer.userId !== actorUserId) {
      throw new ForbiddenException(
        'You may only manage your own unavailable periods',
      );
    }

    const startAt = new Date(dto.startAt);
    const endAt = new Date(dto.endAt);
    if (startAt >= endAt) {
      throw new BadRequestException('startAt must be earlier than endAt');
    }

    const type = dto.type ?? TrainerUnavailabilityType.UNAVAILABLE;
    const isApproved =
      canManage || type !== TrainerUnavailabilityType.LEAVE ? true : false;

    return this.prisma.client.trainerUnavailablePeriod.create({
      data: {
        trainerProfileId,
        type,
        startAt,
        endAt,
        reason: dto.reason?.trim() ?? null,
        isApproved,
        approvedById: isApproved && canManage ? actorUserId : null,
      },
    });
  }

  async removeUnavailablePeriod(
    periodId: string,
    actorUserId: string,
    canManage: boolean,
  ) {
    const period = await this.prisma.client.trainerUnavailablePeriod.findUnique(
      {
        where: { id: periodId },
        include: { trainerProfile: { select: { userId: true } } },
      },
    );
    if (!period) {
      throw new NotFoundException(`Unavailable period ${periodId} not found`);
    }

    if (!canManage && period.trainerProfile.userId !== actorUserId) {
      throw new ForbiddenException(
        'You may only delete your own unavailable periods',
      );
    }

    await this.prisma.client.trainerUnavailablePeriod.delete({
      where: { id: periodId },
    });
    return { deleted: true, id: periodId };
  }

  async assignVehicle(trainerProfileId: string, dto: AssignTrainerVehicleDto) {
    return this.prisma.client.$transaction(async (tx) => {
      const trainer = await tx.trainerProfile.findFirst({
        where: { id: trainerProfileId, deletedAt: null, isActive: true },
      });
      if (!trainer) {
        throw new NotFoundException(
          `Active trainer ${trainerProfileId} not found`,
        );
      }

      const vehicle = await tx.vehicle.findFirst({
        where: { id: dto.vehicleId, deletedAt: null },
      });
      if (!vehicle) {
        throw new NotFoundException(`Vehicle ${dto.vehicleId} not found`);
      }
      if (
        vehicle.status !== 'ACTIVE' ||
        vehicle.statusSubstate !== 'AVAILABLE'
      ) {
        throw new ConflictException(
          `Vehicle ${vehicle.plateNo} is not available for assignment (${vehicle.status}/${vehicle.statusSubstate})`,
        );
      }
      if (this.fleet) {
        await this.fleet.assertSchedulable(dto.vehicleId);
      }

      const activeAssignment = await tx.assetDriverAssignment.findFirst({
        where: {
          vehicleId: dto.vehicleId,
          custodyStatus: CustodyStatus.ASSIGNED,
        },
      });
      if (activeAssignment) {
        throw new ConflictException(
          `Vehicle ${vehicle.plateNo} is already assigned to another trainer`,
        );
      }

      const referenceId = await generateReferenceId(
        tx as unknown as typeof this.prisma.client,
        'assetDriverAssignment',
        ASSET_ASSIGNMENT_PREFIX,
      );

      return tx.assetDriverAssignment.create({
        data: {
          referenceId,
          vehicleId: dto.vehicleId,
          trainerProfileId,
          shiftPattern: dto.shiftPattern?.trim() ?? null,
          handoverOdo: dto.handoverOdo ?? null,
          custodyStatus: CustodyStatus.ASSIGNED,
        },
        include: {
          vehicle: {
            select: {
              id: true,
              plateNo: true,
              make: true,
              model: true,
              licenseClass: true,
            },
          },
          trainerProfile: {
            include: { user: { select: TRAINER_USER_SELECT } },
          },
        },
      });
    });
  }

  async returnVehicle(assignmentId: string) {
    const assignment =
      await this.prisma.client.assetDriverAssignment.findUnique({
        where: { id: assignmentId },
      });
    if (!assignment) {
      throw new NotFoundException(
        `Vehicle assignment ${assignmentId} not found`,
      );
    }
    if (assignment.custodyStatus !== CustodyStatus.ASSIGNED) {
      throw new ConflictException('Vehicle assignment is not currently active');
    }

    return this.prisma.client.assetDriverAssignment.update({
      where: { id: assignmentId },
      data: {
        custodyStatus: CustodyStatus.RETURNED,
        returnedAt: new Date(),
      },
    });
  }

  async listVehicleAssignments(trainerProfileId: string) {
    return this.prisma.client.assetDriverAssignment.findMany({
      where: { trainerProfileId },
      orderBy: { assignedDate: 'desc' },
      include: {
        vehicle: {
          select: {
            id: true,
            plateNo: true,
            make: true,
            model: true,
            licenseClass: true,
            status: true,
            statusSubstate: true,
          },
        },
      },
    });
  }

  async getTrainerDashboard(userId: string) {
    const profile = await this.prisma.client.trainerProfile.findFirst({
      where: { userId, deletedAt: null },
      include: {
        user: { select: TRAINER_USER_SELECT },
        assignments: {
          where: { custodyStatus: CustodyStatus.ASSIGNED },
          include: {
            vehicle: {
              select: {
                id: true,
                plateNo: true,
                make: true,
                model: true,
                licenseClass: true,
                status: true,
                statusSubstate: true,
              },
            },
          },
        },
      },
    });

    if (!profile) {
      throw new NotFoundException(
        'Trainer profile not found for authenticated user',
      );
    }

    const now = new Date();
    const startOfDay = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()),
    );
    const endOfDay = new Date(startOfDay.getTime() + 24 * 60 * 60 * 1000);

    const [
      todaySessions,
      upcomingSessions,
      pendingReschedules,
      recentAttendance,
    ] = await Promise.all([
      this.prisma.client.trainingSession.findMany({
        where: {
          trainerUserId: userId,
          startAt: { gte: startOfDay, lt: endOfDay },
        },
        orderBy: { startAt: 'asc' },
        include: {
          trainee: { select: TRAINER_USER_SELECT },
          vehicle: {
            select: { id: true, plateNo: true, make: true, model: true },
          },
          yard: { select: { id: true, name: true } },
          attendanceRecord: true,
        },
      }),
      this.prisma.client.trainingSession.findMany({
        where: {
          trainerUserId: userId,
          startAt: { gte: now },
          status: { in: [SessionStatus.SCHEDULED, SessionStatus.CHECKED_IN] },
        },
        orderBy: { startAt: 'asc' },
        take: 25,
        include: {
          trainee: { select: TRAINER_USER_SELECT },
          vehicle: {
            select: { id: true, plateNo: true, make: true, model: true },
          },
          yard: { select: { id: true, name: true } },
        },
      }),
      this.prisma.client.sessionRescheduleRequest.findMany({
        where: {
          status: 'PENDING',
          session: { trainerUserId: userId },
        },
        orderBy: { createdAt: 'desc' },
        include: {
          session: {
            select: {
              id: true,
              referenceId: true,
              startAt: true,
              endAt: true,
            },
          },
          requestedBy: { select: TRAINER_USER_SELECT },
        },
      }),
      this.prisma.client.attendanceRecord.findMany({
        where: { trainerUserId: userId },
        orderBy: { scheduledStartAt: 'desc' },
        take: 20,
        include: {
          trainee: { select: TRAINER_USER_SELECT },
          session: { select: { id: true, referenceId: true, status: true } },
        },
      }),
    ]);

    const assignedStudentsMap = new Map<
      string,
      (typeof upcomingSessions)[number]['trainee']
    >();
    for (const s of [...todaySessions, ...upcomingSessions]) {
      if (!assignedStudentsMap.has(s.trainee.id)) {
        assignedStudentsMap.set(s.trainee.id, s.trainee);
      }
    }

    return {
      trainer: profile,
      assignedVehicles: profile.assignments.map((a) => a.vehicle),
      assignedStudents: Array.from(assignedStudentsMap.values()),
      todaySessions,
      upcomingSessions,
      pendingRescheduleRequests: pendingReschedules,
      recentAttendance,
    };
  }

  async getPerformanceReport(query: TrainerPerformanceQueryDto) {
    const trainers = await this.prisma.client.trainerProfile.findMany({
      where: {
        deletedAt: null,
        ...(query.branchId ? { branchId: query.branchId } : {}),
      },
      include: {
        user: { select: TRAINER_USER_SELECT },
        branch: { select: { id: true, name: true, code: true } },
      },
    });

    const reports = await Promise.all(
      trainers.map((t) => this.computeTrainerMetrics(t.id, t.userId, query)),
    );

    return {
      filters: {
        from: query.from ?? null,
        to: query.to ?? null,
        branchId: query.branchId ?? null,
      },
      trainers: reports.map((r, i) => ({
        trainerProfile: trainers[i],
        metrics: r,
      })),
    };
  }

  async getTrainerPerformance(
    trainerProfileId: string,
    query: TrainerPerformanceQueryDto,
  ) {
    const trainer = await this.prisma.client.trainerProfile.findFirst({
      where: { id: trainerProfileId, deletedAt: null },
      include: {
        user: { select: TRAINER_USER_SELECT },
        branch: { select: { id: true, name: true, code: true } },
      },
    });
    if (!trainer) {
      throw new NotFoundException(`Trainer ${trainerProfileId} not found`);
    }

    const metrics = await this.computeTrainerMetrics(
      trainer.id,
      trainer.userId,
      query,
    );

    return { trainerProfile: trainer, metrics };
  }

  private async computeTrainerMetrics(
    _trainerProfileId: string,
    trainerUserId: string,
    query: TrainerPerformanceQueryDto,
  ) {
    const dateFilter: Prisma.DateTimeFilter = {};
    if (query.from) dateFilter.gte = new Date(query.from);
    if (query.to) dateFilter.lte = new Date(query.to);

    const sessionWhere: Prisma.TrainingSessionWhereInput = {
      trainerUserId,
      ...(query.from || query.to ? { startAt: dateFilter } : {}),
    };

    const attendanceWhere: Prisma.AttendanceRecordWhereInput = {
      trainerUserId,
      ...(query.from || query.to ? { scheduledStartAt: dateFilter } : {}),
    };

    const [sessions, attendanceRecords] = await Promise.all([
      this.prisma.client.trainingSession.findMany({
        where: sessionWhere,
        select: {
          id: true,
          traineeUserId: true,
          status: true,
          startAt: true,
          endAt: true,
          terminatedEarlyAt: true,
        },
      }),
      this.prisma.client.attendanceRecord.findMany({
        where: attendanceWhere,
        select: {
          status: true,
          actualDurationMin: true,
          lateMinutes: true,
          isEarlyTermination: true,
        },
      }),
    ]);

    const uniqueStudents = new Set(sessions.map((s) => s.traineeUserId)).size;
    const completedSessions = sessions.filter(
      (s) => s.status === SessionStatus.COMPLETED,
    ).length;
    const missedSessions = sessions.filter(
      (s) => s.status === SessionStatus.NO_SHOW,
    ).length;
    const cancelledSessions = sessions.filter(
      (s) =>
        s.status === SessionStatus.CANCELLED ||
        s.status === SessionStatus.WEATHER_CANCELLED,
    ).length;
    const earlyTerminations = attendanceRecords.filter(
      (a) => a.isEarlyTermination || a.status === 'EARLY_TERMINATION',
    ).length;
    const lateArrivals = attendanceRecords.filter(
      (a) => a.status === 'LATE' || a.lateMinutes > 0,
    ).length;

    const scheduledMinutes = sessions.reduce(
      (acc, s) =>
        acc +
        Math.max(
          0,
          Math.round((s.endAt.getTime() - s.startAt.getTime()) / 60000),
        ),
      0,
    );
    const actualMinutes = attendanceRecords.reduce(
      (acc, a) => acc + (a.actualDurationMin ?? 0),
      0,
    );

    return {
      totalSessions: sessions.length,
      completedSessions,
      missedSessions,
      cancelledSessions,
      earlyTerminations,
      lateArrivals,
      uniqueStudents,
      scheduledHours: Number((scheduledMinutes / 60).toFixed(2)),
      actualTrainingHours: Number((actualMinutes / 60).toFixed(2)),
      completionRate:
        sessions.length > 0
          ? Number(((completedSessions / sessions.length) * 100).toFixed(1))
          : 0,
    };
  }
}
