import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import * as crypto from 'node:crypto';
import * as QRCode from 'qrcode';
import {
  AttendanceCorrectionStatus,
  LocationVerificationStatus,
  NotificationEntityType,
  PracticalAttendanceStatus,
  Prisma,
  SchedulingHistoryAction,
  SessionStatus,
} from '../../../../prisma/generated/client';
import { PrismaService } from '../../../prisma/prisma.service';
import { generateReferenceId } from '../../../utils/reference-id';
import {
  NotificationChannel,
  NotificationDispatcherService,
} from '../../notification/notification-dispatcher.service';
import {
  verifyLocationAgainstYard,
  type GpsVerificationResult,
} from '../shared/geo.util';
import {
  ATTENDANCE_CORRECTION_PREFIX,
  ATTENDANCE_RECORD_PREFIX,
  DEFAULT_GEOFENCE_RADIUS_METERS,
  DEFAULT_LATE_GRACE_MINUTES,
  DEFAULT_QR_TTL_MINUTES,
  QR_ATTENDANCE_LOG_PREFIX,
} from '../shared/practical-training.constants';
import {
  CorrectionDecision,
  CreateAttendanceCorrectionDto,
  DecideAttendanceCorrectionDto,
  EarlyTerminationDto,
  ListAttendanceQueryDto,
  TrainerVerifyAttendanceDto,
} from './dto/attendance-correction.dto';
import {
  GenerateQrDto,
  QrCheckInDto,
  QrCheckOutDto,
} from './dto/qr-attendance.dto';

const USER_SUMMARY_SELECT = {
  id: true,
  referenceId: true,
  name: true,
  firstName: true,
  lastName: true,
  email: true,
} as const;

@Injectable()
export class AttendanceService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationDispatcherService,
  ) {}

  private hashToken(rawToken: string): string {
    return crypto.createHash('sha256').update(rawToken).digest('hex');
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
      // Do not fail attendance flow if notification dispatch warns
    }
  }

  private assertVerifiedLocation(
    geo: GpsVerificationResult,
    action: string,
    gpsProvided: boolean,
  ) {
    if (geo.status === LocationVerificationStatus.VERIFIED) {
      return;
    }
    if (
      geo.status === LocationVerificationStatus.UNAVAILABLE &&
      gpsProvided &&
      geo.distanceMeters === null
    ) {
      return;
    }
    throw new ForbiddenException(
      `${action} requires a verified phone location at the training yard`,
    );
  }

  async generateSessionQr(
    sessionId: string,
    actorUserId: string,
    dto: GenerateQrDto,
    canAdminister: boolean,
  ) {
    const session = await this.prisma.client.trainingSession.findUnique({
      where: { id: sessionId },
      include: {
        trainee: { select: USER_SUMMARY_SELECT },
        trainer: { select: USER_SUMMARY_SELECT },
      },
    });
    if (!session) {
      throw new NotFoundException(`Training session ${sessionId} not found`);
    }
    if (!canAdminister && session.trainerUserId !== actorUserId) {
      throw new ForbiddenException(
        'Only the assigned trainer or an administrator may generate QR codes for this session',
      );
    }
    if (
      session.status === SessionStatus.CANCELLED ||
      session.status === SessionStatus.WEATHER_CANCELLED ||
      session.status === SessionStatus.COMPLETED ||
      session.status === SessionStatus.NO_SHOW
    ) {
      throw new ConflictException(
        `Cannot generate QR code for session with status ${session.status}`,
      );
    }

    const rawToken = crypto.randomBytes(32).toString('base64url');
    const tokenHash = this.hashToken(rawToken);
    const ttlMinutes = dto.ttlMinutes ?? DEFAULT_QR_TTL_MINUTES;
    const now = new Date();
    const expiresAt = new Date(now.getTime() + ttlMinutes * 60 * 1000);

    await this.prisma.client.$transaction(async (tx) => {
      await tx.qrCodeToken.updateMany({
        where: { sessionId, revokedAt: null },
        data: { revokedAt: now },
      });

      await tx.qrCodeToken.create({
        data: {
          tokenHash,
          sessionId,
          traineeUserId: session.traineeUserId,
          trainerUserId: session.trainerUserId,
          expiresAt,
          createdById: actorUserId,
        },
      });
    });

    const qrPayload = JSON.stringify({
      token: rawToken,
      sessionId: session.id,
      traineeUserId: session.traineeUserId,
    });
    const qrDataUrl = await QRCode.toDataURL(qrPayload);

    return {
      sessionId: session.id,
      sessionReferenceId: session.referenceId,
      traineeUserId: session.traineeUserId,
      trainerUserId: session.trainerUserId,
      qrToken: rawToken,
      qrDataUrl,
      expiresAt,
    };
  }

  async checkIn(actorUserId: string, dto: QrCheckInDto) {
    const tokenHash = this.hashToken(dto.token.trim());
    const now = new Date();

    return this.prisma.client.$transaction(async (tx) => {
      const qr = await tx.qrCodeToken.findUnique({
        where: { tokenHash },
        include: {
          session: {
            include: {
              yard: true,
              attendanceRecord: true,
            },
          },
        },
      });

      if (!qr || qr.revokedAt) {
        throw new BadRequestException('Invalid or revoked QR code');
      }
      if (now > qr.expiresAt) {
        throw new BadRequestException('QR code has expired');
      }
      if (qr.traineeUserId !== actorUserId) {
        throw new ForbiddenException(
          'This QR code is assigned to another student',
        );
      }
      if (qr.usedForCheckInAt) {
        throw new ConflictException(
          'QR code has already been used for check-in',
        );
      }

      const session = qr.session;
      if (
        session.status === SessionStatus.CANCELLED ||
        session.status === SessionStatus.WEATHER_CANCELLED ||
        session.status === SessionStatus.COMPLETED ||
        session.status === SessionStatus.NO_SHOW
      ) {
        throw new ConflictException(
          `Cannot check in to a session with status ${session.status}`,
        );
      }

      // Enforce authorized session time window (from 30 min before start until scheduled end)
      const earliestCheckIn = new Date(
        session.startAt.getTime() - 30 * 60 * 1000,
      );
      if (now < earliestCheckIn || now > session.endAt) {
        throw new ForbiddenException(
          'Check-in is only permitted within the authorized session time window',
        );
      }

      if (session.attendanceRecord?.checkInAt) {
        throw new ConflictException(
          'Student has already checked in for this session',
        );
      }

      const geo = verifyLocationAgainstYard({
        latitude: dto.latitude,
        longitude: dto.longitude,
        permissionDenied: dto.permissionDenied,
        yardLatitude: session.yard.latitude
          ? Number(session.yard.latitude)
          : null,
        yardLongitude: session.yard.longitude
          ? Number(session.yard.longitude)
          : null,
        radiusMeters:
          session.yard.geofenceRadiusM || DEFAULT_GEOFENCE_RADIUS_METERS,
      });
      this.assertVerifiedLocation(
        geo,
        'Check-in',
        dto.latitude != null && dto.longitude != null,
      );

      const lateMinutes = Math.max(
        0,
        Math.round((now.getTime() - session.startAt.getTime()) / 60000),
      );
      const attendanceStatus =
        lateMinutes > DEFAULT_LATE_GRACE_MINUTES
          ? PracticalAttendanceStatus.LATE
          : PracticalAttendanceStatus.PRESENT;

      await tx.qrCodeToken.update({
        where: { id: qr.id },
        data: { usedForCheckInAt: now },
      });

      await tx.trainingSession.update({
        where: { id: session.id },
        data: { status: SessionStatus.CHECKED_IN },
      });

      const logRef = await generateReferenceId(
        tx as unknown as typeof this.prisma.client,
        'qrAttendanceLog',
        QR_ATTENDANCE_LOG_PREFIX,
      );

      await tx.qrAttendanceLog.create({
        data: {
          referenceId: logRef,
          sessionId: session.id,
          traineeUserId: actorUserId,
          trainerUserId: session.trainerUserId,
          qrToken: tokenHash,
          gpsLat: dto.latitude ?? null,
          gpsLng: dto.longitude ?? null,
          gpsAccuracyM: dto.accuracyM ?? null,
          withinGeofence: geo.withinGeofence,
          deviceId: dto.deviceId ?? null,
          scannedAt: now,
        },
      });

      let record = session.attendanceRecord;
      if (!record) {
        const recRef = await generateReferenceId(
          tx as unknown as typeof this.prisma.client,
          'attendanceRecord',
          ATTENDANCE_RECORD_PREFIX,
        );
        record = await tx.attendanceRecord.create({
          data: {
            referenceId: recRef,
            sessionId: session.id,
            traineeUserId: actorUserId,
            trainerUserId: session.trainerUserId,
            scheduledStartAt: session.startAt,
            scheduledEndAt: session.endAt,
            checkInAt: now,
            lateMinutes,
            status: attendanceStatus,
            studentCheckInLat: dto.latitude ?? null,
            studentCheckInLng: dto.longitude ?? null,
            studentLocationStatus: geo.status,
          },
        });
      } else {
        record = await tx.attendanceRecord.update({
          where: { id: record.id },
          data: {
            checkInAt: now,
            lateMinutes,
            status: attendanceStatus,
            studentCheckInLat: dto.latitude ?? null,
            studentCheckInLng: dto.longitude ?? null,
            studentLocationStatus: geo.status,
          },
        });
      }

      await tx.schedulingHistory.create({
        data: {
          sessionId: session.id,
          action: SchedulingHistoryAction.CHECKED_IN,
          actorUserId,
          newDataJson: {
            checkInAt: now.toISOString(),
            lateMinutes,
            status: attendanceStatus,
            locationStatus: geo.status,
          },
        },
      });

      return {
        attendanceRecord: record,
        locationVerification: geo,
      };
    });
  }

  async checkOut(actorUserId: string, dto: QrCheckOutDto) {
    if (!dto.token && !dto.sessionId) {
      throw new BadRequestException('Provide either token or sessionId');
    }

    const now = new Date();

    return this.prisma.client.$transaction(async (tx) => {
      let targetSessionId = dto.sessionId;

      if (dto.token) {
        const tokenHash = this.hashToken(dto.token.trim());
        const qr = await tx.qrCodeToken.findUnique({
          where: { tokenHash },
        });
        if (!qr || qr.revokedAt) {
          throw new BadRequestException('Invalid or revoked QR code');
        }
        if (now > qr.expiresAt) {
          throw new BadRequestException('QR code has expired');
        }
        if (qr.traineeUserId !== actorUserId) {
          throw new ForbiddenException(
            'This QR code is assigned to another student',
          );
        }
        if (qr.usedForCheckOutAt) {
          throw new ConflictException(
            'QR code has already been used for check-out',
          );
        }
        targetSessionId = qr.sessionId;

        await tx.qrCodeToken.update({
          where: { id: qr.id },
          data: { usedForCheckOutAt: now },
        });
      }

      const session = await tx.trainingSession.findUnique({
        where: { id: targetSessionId! },
        include: { yard: true, attendanceRecord: true },
      });
      if (!session) {
        throw new NotFoundException(
          `Training session ${targetSessionId} not found`,
        );
      }
      if (session.traineeUserId !== actorUserId) {
        throw new ForbiddenException(
          'You may only check out of your own training session',
        );
      }

      const record = session.attendanceRecord;
      if (!record || !record.checkInAt) {
        throw new ConflictException(
          'Cannot check out before checking in to the session',
        );
      }
      if (record.checkOutAt) {
        throw new ConflictException(
          'Student has already checked out of this session',
        );
      }

      const geo = verifyLocationAgainstYard({
        latitude: dto.latitude,
        longitude: dto.longitude,
        permissionDenied: dto.permissionDenied,
        yardLatitude: session.yard.latitude
          ? Number(session.yard.latitude)
          : null,
        yardLongitude: session.yard.longitude
          ? Number(session.yard.longitude)
          : null,
        radiusMeters:
          session.yard.geofenceRadiusM || DEFAULT_GEOFENCE_RADIUS_METERS,
      });
      this.assertVerifiedLocation(
        geo,
        'Check-out',
        dto.latitude != null && dto.longitude != null,
      );

      const actualDurationMin = Math.max(
        0,
        Math.round((now.getTime() - record.checkInAt.getTime()) / 60000),
      );
      const scheduledDurationMin = Math.max(
        1,
        Math.round(
          (record.scheduledEndAt.getTime() -
            record.scheduledStartAt.getTime()) /
            60000,
        ),
      );

      let nextStatus: PracticalAttendanceStatus;
      if (!record.trainerCheckInLat || !record.trainerCheckInLng) {
        throw new ConflictException(
          'Trainer attendance must be verified before the session can be completed',
        );
      }

      if (record.isEarlyTermination) {
        nextStatus = PracticalAttendanceStatus.EARLY_TERMINATION;
      } else if (actualDurationMin < scheduledDurationMin - 5) {
        nextStatus = PracticalAttendanceStatus.INCOMPLETE;
      } else {
        nextStatus = PracticalAttendanceStatus.COMPLETED;
      }

      const updatedRecord = await tx.attendanceRecord.update({
        where: { id: record.id },
        data: {
          checkOutAt: now,
          actualDurationMin,
          status: nextStatus,
          studentCheckOutLat: dto.latitude ?? null,
          studentCheckOutLng: dto.longitude ?? null,
          ...(record.studentLocationStatus === null
            ? { studentLocationStatus: geo.status }
            : {}),
        },
      });

      await tx.qrAttendanceLog.updateMany({
        where: {
          sessionId: session.id,
          traineeUserId: actorUserId,
          checkoutAt: null,
        },
        data: {
          checkoutAt: now,
          checkoutLat: dto.latitude ?? null,
          checkoutLng: dto.longitude ?? null,
        },
      });

      await tx.trainingSession.update({
        where: { id: session.id },
        data: { status: SessionStatus.COMPLETED },
      });

      await tx.schedulingHistory.create({
        data: {
          sessionId: session.id,
          action: SchedulingHistoryAction.COMPLETED,
          actorUserId,
          newDataJson: {
            checkOutAt: now.toISOString(),
            actualDurationMin,
            status: nextStatus,
          },
        },
      });

      return {
        attendanceRecord: updatedRecord,
        locationVerification: geo,
      };
    });
  }

  async trainerVerifyAttendance(
    sessionId: string,
    actorUserId: string,
    dto: TrainerVerifyAttendanceDto,
    canAdminister: boolean,
  ) {
    const session = await this.prisma.client.trainingSession.findUnique({
      where: { id: sessionId },
      include: { yard: true, attendanceRecord: true },
    });
    if (!session) {
      throw new NotFoundException(`Training session ${sessionId} not found`);
    }
    if (!canAdminister && session.trainerUserId !== actorUserId) {
      throw new ForbiddenException(
        'Only the assigned trainer may verify attendance for this session',
      );
    }

    const geo = verifyLocationAgainstYard({
      latitude: dto.latitude,
      longitude: dto.longitude,
      permissionDenied: dto.permissionDenied,
      yardLatitude: session.yard.latitude
        ? Number(session.yard.latitude)
        : null,
      yardLongitude: session.yard.longitude
        ? Number(session.yard.longitude)
        : null,
      radiusMeters:
        session.yard.geofenceRadiusM || DEFAULT_GEOFENCE_RADIUS_METERS,
    });
    this.assertVerifiedLocation(
      geo,
      'Trainer attendance verification',
      dto.latitude != null && dto.longitude != null,
    );

    return this.prisma.client.$transaction(async (tx) => {
      let record = session.attendanceRecord;
      if (!record) {
        const recRef = await generateReferenceId(
          tx as unknown as typeof this.prisma.client,
          'attendanceRecord',
          ATTENDANCE_RECORD_PREFIX,
        );
        record = await tx.attendanceRecord.create({
          data: {
            referenceId: recRef,
            sessionId: session.id,
            traineeUserId: session.traineeUserId,
            trainerUserId: session.trainerUserId,
            scheduledStartAt: session.startAt,
            scheduledEndAt: session.endAt,
            status: dto.markAbsent
              ? PracticalAttendanceStatus.ABSENT
              : PracticalAttendanceStatus.PENDING,
            trainerCheckInLat: dto.latitude ?? null,
            trainerCheckInLng: dto.longitude ?? null,
            trainerLocationStatus: geo.status,
            remarks: dto.remarks?.trim() ?? null,
          },
        });
      } else {
        record = await tx.attendanceRecord.update({
          where: { id: record.id },
          data: {
            trainerCheckInLat: dto.latitude ?? record.trainerCheckInLat,
            trainerCheckInLng: dto.longitude ?? record.trainerCheckInLng,
            trainerLocationStatus: geo.status,
            ...(dto.markAbsent
              ? { status: PracticalAttendanceStatus.ABSENT }
              : {}),
            ...(dto.remarks !== undefined
              ? { remarks: dto.remarks.trim() || null }
              : {}),
          },
        });
      }

      if (dto.markAbsent) {
        await tx.trainingSession.update({
          where: { id: session.id },
          data: { status: SessionStatus.NO_SHOW },
        });
      }

      return { attendanceRecord: record, locationVerification: geo };
    });
  }

  async terminateSessionEarly(
    sessionId: string,
    actorUserId: string,
    dto: EarlyTerminationDto,
    canAdminister: boolean,
  ) {
    const now = new Date();

    const result = await this.prisma.client.$transaction(async (tx) => {
      const session = await tx.trainingSession.findUnique({
        where: { id: sessionId },
        include: { attendanceRecord: true, yard: true },
      });
      if (!session) {
        throw new NotFoundException(`Training session ${sessionId} not found`);
      }
      if (!canAdminister && session.trainerUserId !== actorUserId) {
        throw new ForbiddenException(
          'Only the assigned trainer or an administrator may terminate a session early',
        );
      }
      const geo = verifyLocationAgainstYard({
        latitude: dto.latitude,
        longitude: dto.longitude,
        permissionDenied: dto.permissionDenied,
        yardLatitude: session.yard.latitude
          ? Number(session.yard.latitude)
          : null,
        yardLongitude: session.yard.longitude
          ? Number(session.yard.longitude)
          : null,
        radiusMeters:
          session.yard.geofenceRadiusM || DEFAULT_GEOFENCE_RADIUS_METERS,
      });
      if (!canAdminister) {
        this.assertVerifiedLocation(
          geo,
          'Early termination',
          dto.latitude != null && dto.longitude != null,
        );
      }
      if (
        session.status === SessionStatus.CANCELLED ||
        session.status === SessionStatus.WEATHER_CANCELLED ||
        session.status === SessionStatus.COMPLETED
      ) {
        throw new ConflictException(
          `Cannot terminate session with status ${session.status}`,
        );
      }

      const record = session.attendanceRecord;
      const actualDurationMin = record?.checkInAt
        ? Math.max(
            0,
            Math.round((now.getTime() - record.checkInAt.getTime()) / 60000),
          )
        : 0;

      const updatedSession = await tx.trainingSession.update({
        where: { id: sessionId },
        data: {
          status: SessionStatus.COMPLETED,
          terminatedEarlyAt: now,
          terminationReason: dto.reason.trim(),
          terminatedById: actorUserId,
        },
      });

      let updatedRecord;
      if (record) {
        updatedRecord = await tx.attendanceRecord.update({
          where: { id: record.id },
          data: {
            checkOutAt: record.checkOutAt ?? now,
            actualDurationMin,
            status: PracticalAttendanceStatus.EARLY_TERMINATION,
            isEarlyTermination: true,
            earlyTerminationReason: dto.reason.trim(),
            earlyTerminatedAt: now,
            earlyTerminatedById: actorUserId,
            trainerCheckInLat: dto.latitude ?? record.trainerCheckInLat,
            trainerCheckInLng: dto.longitude ?? record.trainerCheckInLng,
            trainerLocationStatus: geo.status,
          },
        });
      } else {
        const recRef = await generateReferenceId(
          tx as unknown as typeof this.prisma.client,
          'attendanceRecord',
          ATTENDANCE_RECORD_PREFIX,
        );
        updatedRecord = await tx.attendanceRecord.create({
          data: {
            referenceId: recRef,
            sessionId: session.id,
            traineeUserId: session.traineeUserId,
            trainerUserId: session.trainerUserId,
            scheduledStartAt: session.startAt,
            scheduledEndAt: session.endAt,
            checkOutAt: now,
            actualDurationMin: 0,
            status: PracticalAttendanceStatus.EARLY_TERMINATION,
            isEarlyTermination: true,
            earlyTerminationReason: dto.reason.trim(),
            earlyTerminatedAt: now,
            earlyTerminatedById: actorUserId,
            trainerCheckInLat: dto.latitude ?? null,
            trainerCheckInLng: dto.longitude ?? null,
            trainerLocationStatus: geo.status,
          },
        });
      }

      await tx.schedulingHistory.create({
        data: {
          sessionId,
          action: SchedulingHistoryAction.EARLY_TERMINATED,
          actorUserId,
          reason: dto.reason.trim(),
          newDataJson: {
            terminatedEarlyAt: now.toISOString(),
            actualDurationMin,
          },
        },
      });

      return { session: updatedSession, attendanceRecord: updatedRecord };
    });

    await this.safeNotify(
      result.session.traineeUserId,
      actorUserId,
      'Training Session Ended Early',
      `Session ${result.session.referenceId} was terminated early. Reason: ${dto.reason.trim()}`,
      NotificationEntityType.SESSION,
      result.session.id,
    );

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
          actorUserId,
          'Practical session ended early',
          `Trainer ended session ${result.session.referenceId} early. Reason: ${dto.reason.trim()}`,
          NotificationEntityType.SESSION,
          result.session.id,
        ),
      ),
    );

    return result;
  }

  async markNoShowAbsences() {
    const now = new Date();
    const pending = await this.prisma.client.attendanceRecord.findMany({
      where: {
        status: PracticalAttendanceStatus.PENDING,
        checkInAt: null,
        scheduledEndAt: { lt: now },
      },
      select: { id: true },
    });
    if (!pending.length) return { marked: 0 };
    await this.prisma.client.attendanceRecord.updateMany({
      where: { id: { in: pending.map((row) => row.id) } },
      data: { status: PracticalAttendanceStatus.ABSENT },
    });
    return { marked: pending.length };
  }

  async submitCorrectionRequest(
    recordId: string,
    actorUserId: string,
    dto: CreateAttendanceCorrectionDto,
    canAdminister: boolean,
  ) {
    const record = await this.prisma.client.attendanceRecord.findUnique({
      where: { id: recordId },
    });
    if (!record) {
      throw new NotFoundException(`Attendance record ${recordId} not found`);
    }
    if (!canAdminister && record.trainerUserId !== actorUserId) {
      throw new ForbiddenException(
        'Only the assigned trainer or an administrator may request an attendance correction',
      );
    }

    const referenceId = await generateReferenceId(
      this.prisma.client,
      'attendanceCorrectionRequest',
      ATTENDANCE_CORRECTION_PREFIX,
    );

    return this.prisma.client.attendanceCorrectionRequest.create({
      data: {
        referenceId,
        attendanceRecordId: recordId,
        requestedById: actorUserId,
        reason: dto.reason.trim(),
        requestedStatus: dto.requestedStatus ?? null,
        requestedCheckInAt: dto.requestedCheckInAt
          ? new Date(dto.requestedCheckInAt)
          : null,
        requestedCheckOutAt: dto.requestedCheckOutAt
          ? new Date(dto.requestedCheckOutAt)
          : null,
        requestedRemarks: dto.requestedRemarks?.trim() ?? null,
        originalSnapshotJson: {
          status: record.status,
          checkInAt: record.checkInAt?.toISOString() ?? null,
          checkOutAt: record.checkOutAt?.toISOString() ?? null,
          actualDurationMin: record.actualDurationMin,
          remarks: record.remarks,
        },
      },
    });
  }

  async listCorrectionRequests(actorUserId: string, canViewAll: boolean) {
    return this.prisma.client.attendanceCorrectionRequest.findMany({
      where: canViewAll ? {} : { requestedById: actorUserId },
      orderBy: { createdAt: 'desc' },
      include: {
        attendanceRecord: {
          include: {
            trainee: { select: USER_SUMMARY_SELECT },
            trainer: { select: USER_SUMMARY_SELECT },
            session: { select: { id: true, referenceId: true } },
          },
        },
        requestedBy: { select: USER_SUMMARY_SELECT },
        reviewedBy: { select: USER_SUMMARY_SELECT },
      },
    });
  }

  async decideCorrectionRequest(
    correctionId: string,
    actorUserId: string,
    dto: DecideAttendanceCorrectionDto,
  ) {
    return this.prisma.client.$transaction(async (tx) => {
      const req = await tx.attendanceCorrectionRequest.findUnique({
        where: { id: correctionId },
        include: { attendanceRecord: true },
      });
      if (!req) {
        throw new NotFoundException(
          `Attendance correction request ${correctionId} not found`,
        );
      }
      if (req.status !== AttendanceCorrectionStatus.PENDING) {
        throw new ConflictException(
          `Correction request is already ${req.status}`,
        );
      }

      if (dto.decision === CorrectionDecision.REJECTED) {
        const rejected = await tx.attendanceCorrectionRequest.update({
          where: { id: correctionId },
          data: {
            status: AttendanceCorrectionStatus.REJECTED,
            reviewedById: actorUserId,
            reviewedAt: new Date(),
            reviewNotes: dto.reviewNotes?.trim() ?? null,
          },
        });
        return {
          correctionRequest: rejected,
          attendanceRecord: req.attendanceRecord,
        };
      }

      const nextCheckIn =
        req.requestedCheckInAt ?? req.attendanceRecord.checkInAt;
      const nextCheckOut =
        req.requestedCheckOutAt ?? req.attendanceRecord.checkOutAt;
      const nextDuration =
        nextCheckIn && nextCheckOut
          ? Math.max(
              0,
              Math.round(
                (nextCheckOut.getTime() - nextCheckIn.getTime()) / 60000,
              ),
            )
          : req.attendanceRecord.actualDurationMin;

      const updatedRecord = await tx.attendanceRecord.update({
        where: { id: req.attendanceRecordId },
        data: {
          ...(req.requestedStatus ? { status: req.requestedStatus } : {}),
          ...(req.requestedCheckInAt ? { checkInAt: nextCheckIn } : {}),
          ...(req.requestedCheckOutAt ? { checkOutAt: nextCheckOut } : {}),
          actualDurationMin: nextDuration,
          ...(req.requestedRemarks !== null
            ? { remarks: req.requestedRemarks }
            : {}),
        },
      });

      const approved = await tx.attendanceCorrectionRequest.update({
        where: { id: correctionId },
        data: {
          status: AttendanceCorrectionStatus.APPROVED,
          reviewedById: actorUserId,
          reviewedAt: new Date(),
          reviewNotes: dto.reviewNotes?.trim() ?? null,
        },
      });

      return { correctionRequest: approved, attendanceRecord: updatedRecord };
    });
  }

  async listRecords(
    actorUserId: string,
    query: ListAttendanceQueryDto,
    canViewAll: boolean,
  ) {
    const limit = Math.min(query.limit ?? 20, 100);
    const offset = query.offset ?? 0;

    const where: Prisma.AttendanceRecordWhereInput = {
      ...(query.status ? { status: query.status } : {}),
      ...(query.from || query.to
        ? {
            scheduledStartAt: {
              ...(query.from ? { gte: new Date(query.from) } : {}),
              ...(query.to ? { lte: new Date(query.to) } : {}),
            },
          }
        : {}),
    };

    if (canViewAll) {
      if (query.traineeUserId) where.traineeUserId = query.traineeUserId;
      if (query.trainerUserId) where.trainerUserId = query.trainerUserId;
    } else {
      where.OR = [
        { traineeUserId: actorUserId },
        { trainerUserId: actorUserId },
      ];
    }

    const [rows, total] = await Promise.all([
      this.prisma.client.attendanceRecord.findMany({
        where,
        take: limit,
        skip: offset,
        orderBy: { scheduledStartAt: 'desc' },
        include: {
          trainee: { select: USER_SUMMARY_SELECT },
          trainer: { select: USER_SUMMARY_SELECT },
          session: {
            select: { id: true, referenceId: true, status: true, yardId: true },
          },
        },
      }),
      this.prisma.client.attendanceRecord.count({ where }),
    ]);

    // Protect raw GPS coordinates from non-staff student viewers
    const data = canViewAll
      ? rows
      : rows.map((r) =>
          r.trainerUserId === actorUserId
            ? r
            : {
                ...r,
                studentCheckInLat: undefined,
                studentCheckInLng: undefined,
                studentCheckOutLat: undefined,
                studentCheckOutLng: undefined,
                trainerCheckInLat: undefined,
                trainerCheckInLng: undefined,
              },
        );

    return { data, total, limit, offset };
  }

  async getRegistrarDashboard() {
    const [records, pendingCorrections] = await Promise.all([
      this.prisma.client.attendanceRecord.findMany({
        orderBy: { scheduledStartAt: 'desc' },
        take: 100,
        include: {
          trainee: { select: USER_SUMMARY_SELECT },
          trainer: { select: USER_SUMMARY_SELECT },
          session: { select: { id: true, referenceId: true, status: true } },
        },
      }),
      this.prisma.client.attendanceCorrectionRequest.findMany({
        where: { status: AttendanceCorrectionStatus.PENDING },
        orderBy: { createdAt: 'desc' },
        include: {
          attendanceRecord: {
            include: {
              trainee: { select: USER_SUMMARY_SELECT },
              trainer: { select: USER_SUMMARY_SELECT },
            },
          },
          requestedBy: { select: USER_SUMMARY_SELECT },
        },
      }),
    ]);

    return {
      summary: {
        totalRecords: records.length,
        lateArrivals: records.filter(
          (r) => r.status === PracticalAttendanceStatus.LATE,
        ).length,
        absences: records.filter(
          (r) => r.status === PracticalAttendanceStatus.ABSENT,
        ).length,
        earlyTerminations: records.filter((r) => r.isEarlyTermination).length,
        pendingCorrectionRequests: pendingCorrections.length,
      },
      lateArrivals: records.filter(
        (r) => r.status === PracticalAttendanceStatus.LATE,
      ),
      absences: records.filter(
        (r) => r.status === PracticalAttendanceStatus.ABSENT,
      ),
      earlyTerminations: records.filter((r) => r.isEarlyTermination),
      pendingCorrections,
    };
  }

  async getManagementDashboard(from?: string, to?: string) {
    const dateFilter: Prisma.DateTimeFilter = {};
    if (from) dateFilter.gte = new Date(from);
    if (to) dateFilter.lte = new Date(to);

    const records = await this.prisma.client.attendanceRecord.findMany({
      where: from || to ? { scheduledStartAt: dateFilter } : {},
      include: {
        trainee: { select: USER_SUMMARY_SELECT },
        trainer: { select: USER_SUMMARY_SELECT },
      },
    });

    const statusCounts: Record<string, number> = {};
    let totalActualMinutes = 0;

    for (const r of records) {
      statusCounts[r.status] = (statusCounts[r.status] ?? 0) + 1;
      totalActualMinutes += r.actualDurationMin ?? 0;
    }

    const completedCount =
      statusCounts[PracticalAttendanceStatus.COMPLETED] ?? 0;

    return {
      totalRecords: records.length,
      statusBreakdown: statusCounts,
      completionRate:
        records.length > 0
          ? Number(((completedCount / records.length) * 100).toFixed(1))
          : 0,
      totalActualTrainingHours: Number((totalActualMinutes / 60).toFixed(2)),
    };
  }

  async getTrainerDashboard(trainerUserId: string) {
    const now = new Date();
    const startOfDay = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()),
    );
    const endOfDay = new Date(startOfDay.getTime() + 24 * 60 * 60 * 1000);

    const [todaySessions, incompleteSessions, history] = await Promise.all([
      this.prisma.client.trainingSession.findMany({
        where: {
          trainerUserId,
          startAt: { gte: startOfDay, lt: endOfDay },
        },
        orderBy: { startAt: 'asc' },
        include: {
          trainee: { select: USER_SUMMARY_SELECT },
          attendanceRecord: true,
        },
      }),
      this.prisma.client.attendanceRecord.findMany({
        where: {
          trainerUserId,
          status: {
            in: [
              PracticalAttendanceStatus.INCOMPLETE,
              PracticalAttendanceStatus.EARLY_TERMINATION,
            ],
          },
        },
        orderBy: { scheduledStartAt: 'desc' },
        take: 20,
        include: { trainee: { select: USER_SUMMARY_SELECT } },
      }),
      this.prisma.client.attendanceRecord.findMany({
        where: { trainerUserId },
        orderBy: { scheduledStartAt: 'desc' },
        take: 30,
        include: { trainee: { select: USER_SUMMARY_SELECT } },
      }),
    ]);

    return {
      todaySessions,
      incompleteSessions,
      attendanceHistory: history,
    };
  }

  async getStudentDashboard(traineeUserId: string) {
    const now = new Date();

    const [upcomingSessions, history] = await Promise.all([
      this.prisma.client.trainingSession.findMany({
        where: {
          traineeUserId,
          startAt: { gte: now },
          status: { in: [SessionStatus.SCHEDULED, SessionStatus.CHECKED_IN] },
        },
        orderBy: { startAt: 'asc' },
        take: 20,
        include: {
          trainer: { select: USER_SUMMARY_SELECT },
          vehicle: {
            select: { id: true, plateNo: true, make: true, model: true },
          },
          yard: { select: { id: true, name: true } },
        },
      }),
      this.prisma.client.attendanceRecord.findMany({
        where: { traineeUserId },
        orderBy: { scheduledStartAt: 'desc' },
        select: {
          id: true,
          referenceId: true,
          sessionId: true,
          scheduledStartAt: true,
          scheduledEndAt: true,
          checkInAt: true,
          checkOutAt: true,
          actualDurationMin: true,
          lateMinutes: true,
          status: true,
          studentLocationStatus: true,
          isEarlyTermination: true,
          remarks: true,
          trainer: { select: USER_SUMMARY_SELECT },
        },
      }),
    ]);

    const completedMinutes = history.reduce(
      (acc, r) => acc + (r.actualDurationMin ?? 0),
      0,
    );

    return {
      upcomingSessions,
      completedPracticalHours: Number((completedMinutes / 60).toFixed(2)),
      lateSessionsCount: history.filter(
        (r) => r.status === PracticalAttendanceStatus.LATE || r.lateMinutes > 0,
      ).length,
      missedSessionsCount: history.filter(
        (r) => r.status === PracticalAttendanceStatus.ABSENT,
      ).length,
      attendanceHistory: history,
    };
  }
}
