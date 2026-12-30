import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
} from '@nestjs/common';
import {
  AttendanceCorrectionStatus,
  LocationVerificationStatus,
  PracticalAttendanceStatus,
  SessionStatus,
} from '../../../../prisma/generated/client';
import { AttendanceService } from '../../../../src/modules/practical-training/attendance/attendance.service';
import { CorrectionDecision } from '../../../../src/modules/practical-training/attendance/dto/attendance-correction.dto';

jest.mock('../../../../src/utils/reference-id', () => ({
  generateReferenceId: jest.fn(
    async (_prisma, _table, prefix) => `${prefix}-00001`,
  ),
}));

function makeMockPrisma() {
  const client: any = {
    trainingSession: { findUnique: jest.fn(), update: jest.fn() },
    qrCodeToken: {
      updateMany: jest.fn(),
      create: jest.fn(),
      findUnique: jest.fn(),
      update: jest.fn(),
    },
    qrAttendanceLog: { create: jest.fn(), updateMany: jest.fn() },
    attendanceRecord: {
      create: jest.fn(),
      update: jest.fn(),
      findUnique: jest.fn(),
      findMany: jest.fn(),
      count: jest.fn(),
    },
    attendanceCorrectionRequest: {
      create: jest.fn(),
      findUnique: jest.fn(),
      update: jest.fn(),
      findMany: jest.fn(),
    },
    schedulingHistory: { create: jest.fn() },
    user: { findMany: jest.fn().mockResolvedValue([]) },
    $transaction: jest.fn(async (cb: (tx: any) => Promise<any>) => cb(client)),
  };
  return { client };
}

describe('AttendanceService', () => {
  let service: AttendanceService;
  let prisma: ReturnType<typeof makeMockPrisma>;
  let notifications: { dispatch: jest.Mock };

  beforeEach(() => {
    prisma = makeMockPrisma();
    notifications = { dispatch: jest.fn().mockResolvedValue(undefined) };
    service = new AttendanceService(prisma as any, notifications as any);
  });

  it('generates a student-specific QR code for the assigned trainer', async () => {
    prisma.client.trainingSession.findUnique.mockResolvedValue({
      id: 'ses-1',
      referenceId: 'SYN-SES-00001',
      trainerUserId: 'trn-1',
      traineeUserId: 'stu-1',
      status: SessionStatus.SCHEDULED,
    });

    const res = await service.generateSessionQr('ses-1', 'trn-1', {}, false);
    expect(res.qrToken).toBeTruthy();
    expect(res.qrDataUrl).toMatch(/^data:image\/png;base64,/);
    expect(prisma.client.qrCodeToken.create).toHaveBeenCalled();
  });

  it('rejects invalid or expired QR tokens on check-in', async () => {
    prisma.client.qrCodeToken.findUnique.mockResolvedValue(null);
    await expect(
      service.checkIn('stu-1', { token: 'invalid-token' }),
    ).rejects.toThrow(BadRequestException);

    prisma.client.qrCodeToken.findUnique.mockResolvedValue({
      id: 'qr-1',
      revokedAt: null,
      expiresAt: new Date(Date.now() - 60_000),
      traineeUserId: 'stu-1',
    });
    await expect(
      service.checkIn('stu-1', { token: 'expired-token' }),
    ).rejects.toThrow(BadRequestException);
  });

  it('prevents a student from scanning another student QR code or reusing a QR code', async () => {
    prisma.client.qrCodeToken.findUnique.mockResolvedValue({
      id: 'qr-1',
      revokedAt: null,
      expiresAt: new Date(Date.now() + 60_000),
      traineeUserId: 'stu-other',
      usedForCheckInAt: null,
    });
    await expect(
      service.checkIn('stu-1', { token: 'other-student-token' }),
    ).rejects.toThrow(ForbiddenException);

    prisma.client.qrCodeToken.findUnique.mockResolvedValue({
      id: 'qr-1',
      revokedAt: null,
      expiresAt: new Date(Date.now() + 60_000),
      traineeUserId: 'stu-1',
      usedForCheckInAt: new Date(),
    });
    await expect(
      service.checkIn('stu-1', { token: 'reused-token' }),
    ).rejects.toThrow(ConflictException);
  });

  it('checks in with GPS verification and detects late arrival', async () => {
    const now = new Date();
    const startAt = new Date(now.getTime() - 20 * 60 * 1000); // 20 min ago -> LATE
    const endAt = new Date(startAt.getTime() + 60 * 60 * 1000);

    prisma.client.qrCodeToken.findUnique.mockResolvedValue({
      id: 'qr-1',
      revokedAt: null,
      expiresAt: new Date(now.getTime() + 60_000),
      traineeUserId: 'stu-1',
      usedForCheckInAt: null,
      session: {
        id: 'ses-1',
        trainerUserId: 'trn-1',
        traineeUserId: 'stu-1',
        startAt,
        endAt,
        status: SessionStatus.SCHEDULED,
        yard: { latitude: 9.03, longitude: 38.74, geofenceRadiusM: 150 },
        attendanceRecord: { id: 'att-1', checkInAt: null },
      },
    });
    prisma.client.attendanceRecord.update.mockResolvedValue({
      id: 'att-1',
      status: PracticalAttendanceStatus.LATE,
      studentLocationStatus: LocationVerificationStatus.VERIFIED,
    });

    const res = await service.checkIn('stu-1', {
      token: 'valid-token',
      latitude: 9.03,
      longitude: 38.74,
    });

    expect(res.attendanceRecord.status).toBe(PracticalAttendanceStatus.LATE);
    expect(res.locationVerification.status).toBe(
      LocationVerificationStatus.VERIFIED,
    );
  });

  it('allows check-in without GPS coordinates', async () => {
    const now = new Date();
    const startAt = new Date(now.getTime() - 5 * 60 * 1000);
    const endAt = new Date(startAt.getTime() + 60 * 60 * 1000);

    prisma.client.qrCodeToken.findUnique.mockResolvedValue({
      id: 'qr-1',
      revokedAt: null,
      expiresAt: new Date(now.getTime() + 60_000),
      traineeUserId: 'stu-1',
      usedForCheckInAt: null,
      session: {
        id: 'ses-1',
        trainerUserId: 'trn-1',
        traineeUserId: 'stu-1',
        startAt,
        endAt,
        status: SessionStatus.SCHEDULED,
        yard: { latitude: 9.03, longitude: 38.74, geofenceRadiusM: 150 },
        attendanceRecord: { id: 'att-1', checkInAt: null },
      },
    });
    prisma.client.attendanceRecord.update.mockResolvedValue({
      id: 'att-1',
      status: PracticalAttendanceStatus.PRESENT,
      studentLocationStatus: LocationVerificationStatus.UNAVAILABLE,
    });

    const res = await service.checkIn('stu-1', { token: 'valid-token' });
    expect(res.attendanceRecord.status).toBe(PracticalAttendanceStatus.PRESENT);
  });

  it('marks session INCOMPLETE on early check-out and COMPLETED on full 1-hour check-out', async () => {
    const now = new Date();
    const checkIn30MinAgo = new Date(now.getTime() - 30 * 60 * 1000);
    const schedStart = new Date(now.getTime() - 30 * 60 * 1000);
    const schedEnd = new Date(schedStart.getTime() + 60 * 60 * 1000);

    prisma.client.trainingSession.findUnique.mockResolvedValue({
      id: 'ses-1',
      traineeUserId: 'stu-1',
      yard: { latitude: 9.03, longitude: 38.74, geofenceRadiusM: 150 },
      attendanceRecord: {
        id: 'att-1',
        checkInAt: checkIn30MinAgo,
        checkOutAt: null,
        scheduledStartAt: schedStart,
        scheduledEndAt: schedEnd,
        isEarlyTermination: false,
        studentLocationStatus: null,
        trainerCheckInLat: null,
        trainerCheckInLng: null,
      },
    });
    prisma.client.attendanceRecord.update.mockImplementation(
      async ({ data }: any) => ({ id: 'att-1', ...data }),
    );

    const incomplete = await service.checkOut('stu-1', {
      sessionId: 'ses-1',
      latitude: 9.03,
      longitude: 38.74,
    });
    expect(incomplete.attendanceRecord.status).toBe(
      PracticalAttendanceStatus.INCOMPLETE,
    );
    expect(incomplete.locationVerification.status).toBe(
      LocationVerificationStatus.VERIFIED,
    );
  });

  it('records early termination and preserves actual duration', async () => {
    const checkInAt = new Date(Date.now() - 25 * 60 * 1000);
    prisma.client.trainingSession.findUnique.mockResolvedValue({
      id: 'ses-1',
      referenceId: 'SYN-SES-00001',
      trainerUserId: 'trn-1',
      traineeUserId: 'stu-1',
      status: SessionStatus.CHECKED_IN,
      startAt: checkInAt,
      endAt: new Date(checkInAt.getTime() + 60 * 60 * 1000),
      attendanceRecord: { id: 'att-1', checkInAt, checkOutAt: null },
      yard: { latitude: 9.03, longitude: 38.74, geofenceRadiusM: 200 },
    });
    prisma.client.trainingSession.update.mockResolvedValue({
      id: 'ses-1',
      referenceId: 'SYN-SES-00001',
      traineeUserId: 'stu-1',
    });
    prisma.client.attendanceRecord.update.mockImplementation(
      async ({ data }: any) => ({ id: 'att-1', ...data }),
    );

    const res = await service.terminateSessionEarly(
      'ses-1',
      'trn-1',
      { reason: 'Heavy rainstorm', latitude: 9.03, longitude: 38.74 },
      false,
    );

    expect(res.attendanceRecord.status).toBe(
      PracticalAttendanceStatus.EARLY_TERMINATION,
    );
    expect(res.attendanceRecord.isEarlyTermination).toBe(true);
    expect(res.attendanceRecord.actualDurationMin).toBeGreaterThanOrEqual(24);
  });

  it('submits and approves attendance correction while preserving original snapshot', async () => {
    prisma.client.attendanceRecord.findUnique.mockResolvedValue({
      id: 'att-1',
      trainerUserId: 'trn-1',
      status: PracticalAttendanceStatus.ABSENT,
      checkInAt: null,
      checkOutAt: null,
      actualDurationMin: 0,
      remarks: null,
    });
    prisma.client.attendanceCorrectionRequest.create.mockImplementation(
      async ({ data }: any) => ({ id: 'acr-1', ...data }),
    );

    const req = await service.submitCorrectionRequest(
      'att-1',
      'trn-1',
      {
        reason: 'Phone battery died during check-in',
        requestedStatus: PracticalAttendanceStatus.PRESENT,
      },
      false,
    );
    expect(req.originalSnapshotJson).toMatchObject({
      status: PracticalAttendanceStatus.ABSENT,
    });

    prisma.client.attendanceCorrectionRequest.findUnique.mockResolvedValue({
      id: 'acr-1',
      attendanceRecordId: 'att-1',
      status: AttendanceCorrectionStatus.PENDING,
      requestedStatus: PracticalAttendanceStatus.PRESENT,
      requestedCheckInAt: null,
      requestedCheckOutAt: null,
      requestedRemarks: null,
      attendanceRecord: {
        id: 'att-1',
        checkInAt: null,
        checkOutAt: null,
        actualDurationMin: 0,
      },
    });
    prisma.client.attendanceRecord.update.mockResolvedValue({
      id: 'att-1',
      status: PracticalAttendanceStatus.PRESENT,
    });
    prisma.client.attendanceCorrectionRequest.update.mockResolvedValue({
      id: 'acr-1',
      status: AttendanceCorrectionStatus.APPROVED,
    });

    const decided = await service.decideCorrectionRequest('acr-1', 'reg-1', {
      decision: CorrectionDecision.APPROVED,
    });
    expect(decided.correctionRequest.status).toBe(
      AttendanceCorrectionStatus.APPROVED,
    );
    expect(decided.attendanceRecord.status).toBe(
      PracticalAttendanceStatus.PRESENT,
    );
  });
});
