import { ConflictException, NotFoundException } from '@nestjs/common';
import {
  RescheduleRequestStatus,
  SessionStatus,
  VehicleStatus,
  VehicleSubstatus,
  WaitlistOfferStatus,
} from '../../../../prisma/generated/client';
import { RescheduleDecision } from '../../../../src/modules/practical-training/scheduling/dto/reschedule-cancel.dto';
import { SchedulingService } from '../../../../src/modules/practical-training/scheduling/scheduling.service';

jest.mock('../../../../src/utils/reference-id', () => ({
  generateReferenceId: jest.fn(
    async (_prisma, _table, prefix) => `${prefix}-00001`,
  ),
}));

function makeMockPrisma() {
  const client: any = {
    traineeProfile: { findFirst: jest.fn() },
    enrollment: {
      findFirst: jest.fn().mockResolvedValue({
        licenseClass: 'B',
        paymentOption: 'FULL',
        lockedPrice: 0,
        id: 'enr-1',
      }),
    },
    assetDriverAssignment: {
      findFirst: jest.fn().mockResolvedValue({ id: 'asg-1' }),
    },
    invoice: { findMany: jest.fn().mockResolvedValue([]) },
    trainerProfile: {
      findFirst: jest.fn(),
      findMany: jest.fn(),
      count: jest.fn(),
    },
    vehicle: { findFirst: jest.fn(), findMany: jest.fn(), count: jest.fn() },
    yard: { findFirst: jest.fn(), findMany: jest.fn() },
    employeeProfile: { findFirst: jest.fn() },
    leaveRequest: { findFirst: jest.fn() },
    trainingSession: {
      findFirst: jest.fn(),
      findUnique: jest.fn(),
      findMany: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      count: jest.fn(),
    },
    attendanceRecord: { create: jest.fn(), updateMany: jest.fn() },
    schedulingHistory: { create: jest.fn(), findMany: jest.fn() },
    sessionRescheduleRequest: {
      create: jest.fn(),
      findUnique: jest.fn(),
      update: jest.fn(),
      findMany: jest.fn(),
    },
    sessionSubstitution: { create: jest.fn(), findMany: jest.fn() },
    waitlistEntry: {
      create: jest.fn(),
      findMany: jest.fn(),
      findUnique: jest.fn(),
      update: jest.fn(),
    },
    user: { findMany: jest.fn().mockResolvedValue([]) },
    $transaction: jest.fn(async (cb: (tx: any) => Promise<any>) => cb(client)),
  };
  return { client };
}

describe('SchedulingService', () => {
  let service: SchedulingService;
  let prisma: ReturnType<typeof makeMockPrisma>;
  let notifications: { dispatch: jest.Mock };

  beforeEach(() => {
    prisma = makeMockPrisma();
    notifications = { dispatch: jest.fn().mockResolvedValue(undefined) };
    service = new SchedulingService(prisma as any, notifications as any);
  });

  function stubValidResources() {
    prisma.client.traineeProfile.findFirst.mockResolvedValue({
      id: 'stu-p1',
      userId: 'stu-1',
      availability: [
        {
          dayOfWeek: 1,
          startTime: '08:00',
          endTime: '17:00',
          isAvailable: true,
          effectiveFrom: new Date('2026-01-01T00:00:00Z'),
          effectiveUntil: null,
        },
      ],
    });
    prisma.client.trainerProfile.findFirst.mockResolvedValue({
      id: 'trn-p1',
      userId: 'trn-1',
      isActive: true,
      isSafetyFlagged: false,
      licenseNumber: 'LIC-123',
      licenseClass: 'B',
      licenseExpiresAt: new Date('2028-01-01T00:00:00Z'),
      instructorPermitNo: 'PER-123',
      permitExpiresAt: new Date('2028-01-01T00:00:00Z'),
      availability: [
        {
          dayOfWeek: 1, // Monday 2026-12-28
          startTime: '08:00',
          endTime: '17:00',
          isAvailable: true,
          effectiveFrom: new Date('2026-01-01T00:00:00Z'),
          effectiveUntil: null,
        },
      ],
      unavailability: [],
    });
    prisma.client.vehicle.findFirst.mockResolvedValue({
      id: 'veh-1',
      plateNo: 'AA-100',
      licenseClass: 'B',
      status: VehicleStatus.ACTIVE,
      statusSubstate: VehicleSubstatus.AVAILABLE,
    });
    prisma.client.yard.findFirst.mockResolvedValue({
      id: 'yard-1',
      branchId: 'br-1',
      isActive: true,
    });
    prisma.client.employeeProfile.findFirst.mockResolvedValue(null);
    prisma.client.trainingSession.findFirst.mockResolvedValue(null);
  }

  it('creates a 1-hour session when student, trainer, and vehicle are available', async () => {
    stubValidResources();
    prisma.client.trainingSession.create.mockResolvedValue({
      id: 'ses-1',
      referenceId: 'SYN-SES-00001',
      traineeUserId: 'stu-1',
      trainerUserId: 'trn-1',
      vehicleId: 'veh-1',
      startAt: new Date('2026-12-28T09:00:00Z'),
      endAt: new Date('2026-12-28T10:00:00Z'),
      status: SessionStatus.SCHEDULED,
    });

    const res = await service.createSession('reg-1', {
      traineeUserId: 'stu-1',
      trainerUserId: 'trn-1',
      vehicleId: 'veh-1',
      yardId: 'yard-1',
      startAt: '2026-12-28T09:00:00Z',
    });

    expect(res.id).toBe('ses-1');
    expect(prisma.client.attendanceRecord.create).toHaveBeenCalled();
    expect(prisma.client.schedulingHistory.create).toHaveBeenCalled();
    expect(notifications.dispatch).toHaveBeenCalledTimes(2);
  });

  it('rejects session when trainer is outside working availability', async () => {
    stubValidResources();

    await expect(
      service.createSession('reg-1', {
        traineeUserId: 'stu-1',
        trainerUserId: 'trn-1',
        vehicleId: 'veh-1',
        yardId: 'yard-1',
        startAt: '2026-12-28T19:00:00Z',
      }),
    ).rejects.toThrow(ConflictException);
  });

  it('rejects session when vehicle is under maintenance', async () => {
    stubValidResources();
    prisma.client.vehicle.findFirst.mockResolvedValue({
      id: 'veh-1',
      plateNo: 'AA-100',
      status: VehicleStatus.ACTIVE,
      statusSubstate: VehicleSubstatus.IN_WORKSHOP,
    });

    await expect(
      service.createSession('reg-1', {
        traineeUserId: 'stu-1',
        trainerUserId: 'trn-1',
        vehicleId: 'veh-1',
        yardId: 'yard-1',
        startAt: '2026-12-28T09:00:00Z',
      }),
    ).rejects.toThrow(ConflictException);
  });

  it('rejects overlapping sessions for trainer/vehicle/student', async () => {
    stubValidResources();
    prisma.client.trainingSession.findFirst
      .mockResolvedValueOnce({ id: 'conflict-1', referenceId: 'SYN-SES-999' })
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(null);

    await expect(
      service.createSession('reg-1', {
        traineeUserId: 'stu-1',
        trainerUserId: 'trn-1',
        vehicleId: 'veh-1',
        yardId: 'yard-1',
        startAt: '2026-12-28T09:00:00Z',
      }),
    ).rejects.toThrow(ConflictException);
  });

  it('approves a reschedule request and preserves original booking in history', async () => {
    stubValidResources();
    prisma.client.sessionRescheduleRequest.findUnique.mockResolvedValue({
      id: 'rsc-1',
      sessionId: 'ses-1',
      status: RescheduleRequestStatus.PENDING,
      requestedStartAt: new Date('2026-12-28T11:00:00Z'),
      requestedEndAt: new Date('2026-12-28T12:00:00Z'),
      reason: 'Doctor appointment',
      session: {
        id: 'ses-1',
        referenceId: 'SYN-SES-00001',
        traineeUserId: 'stu-1',
        trainerUserId: 'trn-1',
        vehicleId: 'veh-1',
        yardId: 'yard-1',
        startAt: new Date('2026-12-28T09:00:00Z'),
        endAt: new Date('2026-12-28T10:00:00Z'),
      },
    });
    prisma.client.trainingSession.update.mockResolvedValue({
      id: 'ses-1',
      referenceId: 'SYN-SES-00001',
      traineeUserId: 'stu-1',
      trainerUserId: 'trn-1',
    });
    prisma.client.sessionRescheduleRequest.update.mockResolvedValue({
      id: 'rsc-1',
      status: RescheduleRequestStatus.APPROVED,
    });

    const res = await service.decideRescheduleRequest('rsc-1', 'reg-1', {
      decision: RescheduleDecision.APPROVED,
    });

    expect(res.request.status).toBe(RescheduleRequestStatus.APPROVED);
    expect(prisma.client.schedulingHistory.create).toHaveBeenCalled();
  });

  it('cancels a session and notifies waiting-list students', async () => {
    prisma.client.trainingSession.findUnique.mockResolvedValue({
      id: 'ses-1',
      referenceId: 'SYN-SES-00001',
      traineeUserId: 'stu-1',
      trainerUserId: 'trn-1',
      branchId: 'br-1',
      licenseClass: 'B',
      startAt: new Date('2026-12-28T09:00:00Z'),
      status: SessionStatus.SCHEDULED,
    });
    prisma.client.trainingSession.update.mockResolvedValue({
      id: 'ses-1',
      referenceId: 'SYN-SES-00001',
      traineeUserId: 'stu-1',
      trainerUserId: 'trn-1',
      branchId: 'br-1',
      licenseClass: 'B',
      startAt: new Date('2026-12-28T09:00:00Z'),
      status: SessionStatus.CANCELLED,
    });
    prisma.client.waitlistEntry.findMany.mockResolvedValue([
      {
        id: 'wtl-1',
        traineeUserId: 'stu-2',
        status: WaitlistOfferStatus.WAITING,
      },
    ]);

    const res = await service.cancelSession(
      'ses-1',
      'reg-1',
      { reason: 'Student sick' },
      true,
    );

    expect(res.status).toBe(SessionStatus.CANCELLED);
    expect(notifications.dispatch).toHaveBeenCalledTimes(3);
  });

  it('replaces a vehicle and records substitution history', async () => {
    stubValidResources();
    prisma.client.trainingSession.findUnique.mockResolvedValue({
      id: 'ses-1',
      referenceId: 'SYN-SES-00001',
      traineeUserId: 'stu-1',
      trainerUserId: 'trn-1',
      vehicleId: 'veh-1',
      yardId: 'yard-1',
      startAt: new Date('2026-12-28T09:00:00Z'),
      endAt: new Date('2026-12-28T10:00:00Z'),
      status: SessionStatus.SCHEDULED,
    });
    prisma.client.sessionSubstitution.create.mockResolvedValue({ id: 'sub-1' });
    prisma.client.trainingSession.update.mockResolvedValue({
      id: 'ses-1',
      referenceId: 'SYN-SES-00001',
      traineeUserId: 'stu-1',
      trainerUserId: 'trn-1',
      vehicleId: 'veh-2',
      vehicle: { id: 'veh-2', plateNo: 'AA-200' },
    });

    const res = await service.replaceVehicle('ses-1', 'reg-1', {
      replacementVehicleId: 'veh-2',
      reason: 'Flat tire',
    });

    expect(res.session.vehicleId).toBe('veh-2');
    expect(prisma.client.sessionSubstitution.create).toHaveBeenCalled();
  });

  it('throws NotFoundException when assigning non-existent waitlist entry', async () => {
    prisma.client.waitlistEntry.findUnique.mockResolvedValue(null);
    await expect(
      service.assignFromWaitlist('wtl-missing', 'reg-1', {
        trainerUserId: 'trn-1',
        vehicleId: 'veh-1',
        yardId: 'yard-1',
        startAt: '2026-12-28T09:00:00Z',
      }),
    ).rejects.toThrow(NotFoundException);
  });

  describe('student identity', () => {
    const STUDENT = 'FYlpm4hwUeefywxwm30I7OHa3b6TOVwI';
    const session = {
      traineeUserId: STUDENT,
      trainerUserId: 'trn-1',
      vehicleId: 'veh-1',
      yardId: 'yard-1',
      enrollmentId: 'enr-other',
      startAt: '2026-12-28T09:00:00.000Z',
    };

    it("rejects a session that names another student's enrollment", async () => {
      stubValidResources();
      prisma.client.enrollment.findFirst.mockResolvedValue(null);
      await expect(service.createSession('reg-1', session)).rejects.toThrow(
        /does not belong to this student/,
      );
      expect(prisma.client.trainingSession.create).not.toHaveBeenCalled();
    });

    it('rejects a license class that differs from the enrollment', async () => {
      stubValidResources();
      await expect(
        service.createSession('reg-1', {
          ...session,
          licenseClass: 'A' as any,
        }),
      ).rejects.toThrow(/license classes must match/);
    });

    it('lets registrars waitlist a student but not students waitlist others', async () => {
      prisma.client.traineeProfile.findFirst.mockResolvedValue({ id: 'p-1' });
      prisma.client.waitlistEntry.create.mockResolvedValue({ id: 'w-1' });
      await expect(
        service.joinWaitlist('other-student', { traineeUserId: STUDENT }),
      ).rejects.toThrow(/only add yourself/);
      await service.joinWaitlist('reg-1', { traineeUserId: STUDENT }, true);
      expect(
        prisma.client.waitlistEntry.create.mock.calls[0][0].data.traineeUserId,
      ).toBe(STUDENT);
    });
  });
});
