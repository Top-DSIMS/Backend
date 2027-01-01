import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
} from '@nestjs/common';
import {
  CustodyStatus,
  DocumentVerificationStatus,
  TrainerDocumentType,
} from '../../../../prisma/generated/client';
import { TrainerService } from '../../../../src/modules/practical-training/trainers/trainer.service';

jest.mock('../../../../src/utils/reference-id', () => ({
  generateReferenceId: jest.fn(
    async (_prisma, _table, prefix) => `${prefix}-00001`,
  ),
}));

function makeMockPrisma() {
  const client: any = {
    branch: { findFirst: jest.fn() },
    user: {
      findFirst: jest.fn(),
      findUnique: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    },
    authorityBundle: { findUnique: jest.fn() },
    branchMembership: { upsert: jest.fn() },
    trainerProfile: {
      findFirst: jest.fn(),
      findMany: jest.fn(),
      count: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    },
    trainerDocument: {
      create: jest.fn(),
      findMany: jest.fn(),
      findFirst: jest.fn(),
      update: jest.fn(),
    },
    trainerAvailability: {
      deleteMany: jest.fn(),
      createMany: jest.fn(),
      findMany: jest.fn(),
    },
    trainerUnavailablePeriod: {
      findMany: jest.fn(),
      create: jest.fn(),
      findUnique: jest.fn(),
      delete: jest.fn(),
    },
    vehicle: { findFirst: jest.fn() },
    assetDriverAssignment: {
      findFirst: jest.fn(),
      create: jest.fn(),
      findUnique: jest.fn(),
      update: jest.fn(),
      findMany: jest.fn(),
    },
    trainingSession: { findMany: jest.fn() },
    attendanceRecord: { findMany: jest.fn() },
    $transaction: jest.fn(async (cb: (tx: any) => Promise<any>) => cb(client)),
  };
  return { client };
}

describe('TrainerService', () => {
  let service: TrainerService;
  let prisma: ReturnType<typeof makeMockPrisma>;

  beforeEach(() => {
    prisma = makeMockPrisma();
    service = new TrainerService(prisma as any);
  });

  it('registers a new trainer user and profile', async () => {
    prisma.client.user.findUnique.mockResolvedValue(null);
    prisma.client.authorityBundle.findUnique.mockResolvedValue({
      id: 'bundle-trainer',
    });
    prisma.client.user.create.mockResolvedValue({ id: 'user-1' });
    prisma.client.trainerProfile.create.mockResolvedValue({
      id: 'tp-1',
      referenceId: 'SYN-TRN-00001',
      userId: 'user-1',
    });

    const res = await service.registerTrainer(
      {
        email: 'trainer@example.com',
        firstName: 'Abebe',
        lastName: 'Kebede',
        licenseNumber: 'LIC-123',
        licenseExpiresAt: '2028-01-01',
        instructorPermitNo: 'PER-123',
        permitExpiresAt: '2028-01-01',
      },
      { role: 'ADMIN' },
    );

    expect(res.id).toBe('tp-1');
    expect(prisma.client.user.create).toHaveBeenCalled();
    expect(prisma.client.trainerProfile.create).toHaveBeenCalled();
  });

  it('rejects duplicate trainer profile for existing user', async () => {
    prisma.client.user.findFirst.mockResolvedValue({ id: 'user-1' });
    prisma.client.trainerProfile.findFirst.mockResolvedValue({
      id: 'tp-existing',
    });

    await expect(
      service.registerTrainer(
        {
          userId: 'user-1',
          licenseNumber: 'LIC-123',
          licenseExpiresAt: '2028-01-01',
          instructorPermitNo: 'PER-123',
          permitExpiresAt: '2028-01-01',
        },
        { role: 'ADMIN' },
      ),
    ).rejects.toThrow(ConflictException);
  });

  it('blocks non-manager trainer from updating privileged license fields', async () => {
    prisma.client.trainerProfile.findFirst.mockResolvedValue({
      id: 'tp-1',
      userId: 'user-1',
    });

    await expect(
      service.updateTrainer(
        'tp-1',
        'user-1',
        { licenseNumber: 'NEW-999' },
        false,
      ),
    ).rejects.toThrow(ForbiddenException);
  });

  it('allows registrar to verify or reject a trainer document', async () => {
    prisma.client.trainerDocument.findFirst.mockResolvedValue({ id: 'doc-1' });
    prisma.client.trainerDocument.update.mockResolvedValue({
      id: 'doc-1',
      verificationStatus: DocumentVerificationStatus.APPROVED,
    });

    const res = await service.verifyDocument('doc-1', 'reg-1', {
      status: DocumentVerificationStatus.APPROVED,
    });
    expect(res.verificationStatus).toBe(DocumentVerificationStatus.APPROVED);

    await expect(
      service.verifyDocument('doc-1', 'reg-1', {
        status: DocumentVerificationStatus.REJECTED,
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it('adds a trainer document', async () => {
    prisma.client.trainerProfile.findFirst.mockResolvedValue({
      id: 'tp-1',
      userId: 'user-1',
    });
    prisma.client.trainerDocument.create.mockResolvedValue({
      id: 'doc-1',
      documentType: TrainerDocumentType.DRIVING_LICENSE,
    });

    const doc = await service.addDocument(
      'tp-1',
      'user-1',
      {
        documentType: TrainerDocumentType.DRIVING_LICENSE,
        title: 'Class B License',
      },
      false,
    );
    expect(doc.id).toBe('doc-1');
  });

  it('rejects invalid recurring availability window where startTime >= endTime', async () => {
    prisma.client.trainerProfile.findFirst.mockResolvedValue({
      id: 'tp-1',
      userId: 'user-1',
    });

    await expect(
      service.setAvailability(
        'tp-1',
        'user-1',
        { windows: [{ dayOfWeek: 1, startTime: '17:00', endTime: '08:00' }] },
        false,
      ),
    ).rejects.toThrow(BadRequestException);
  });

  it('assigns an available vehicle and prevents double assignment', async () => {
    prisma.client.trainerProfile.findFirst.mockResolvedValue({
      id: 'tp-1',
      isActive: true,
    });
    prisma.client.vehicle.findFirst.mockResolvedValue({
      id: 'veh-1',
      plateNo: 'AA-12345',
      status: 'ACTIVE',
      statusSubstate: 'AVAILABLE',
    });
    prisma.client.assetDriverAssignment.findFirst.mockResolvedValue(null);
    prisma.client.assetDriverAssignment.create.mockResolvedValue({
      id: 'asg-1',
      custodyStatus: CustodyStatus.ASSIGNED,
    });

    const assigned = await service.assignVehicle('tp-1', {
      vehicleId: 'veh-1',
    });
    expect(assigned.custodyStatus).toBe(CustodyStatus.ASSIGNED);

    prisma.client.assetDriverAssignment.findFirst.mockResolvedValue({
      id: 'asg-1',
    });
    await expect(
      service.assignVehicle('tp-1', { vehicleId: 'veh-1' }),
    ).rejects.toThrow(ConflictException);
  });

  it('computes trainer performance metrics accurately', async () => {
    prisma.client.trainerProfile.findFirst.mockResolvedValue({
      id: 'tp-1',
      userId: 'user-1',
    });
    prisma.client.trainingSession.findMany.mockResolvedValue([
      {
        id: 's1',
        traineeUserId: 'stu-1',
        status: 'COMPLETED',
        startAt: new Date('2026-12-28T09:00:00Z'),
        endAt: new Date('2026-12-28T10:00:00Z'),
      },
      {
        id: 's2',
        traineeUserId: 'stu-2',
        status: 'NO_SHOW',
        startAt: new Date('2026-12-28T11:00:00Z'),
        endAt: new Date('2026-12-28T12:00:00Z'),
      },
    ]);
    prisma.client.attendanceRecord.findMany.mockResolvedValue([
      {
        status: 'COMPLETED',
        actualDurationMin: 60,
        lateMinutes: 0,
        isEarlyTermination: false,
      },
    ]);

    const perf = await service.getTrainerPerformance('tp-1', {});
    expect(perf.metrics.totalSessions).toBe(2);
    expect(perf.metrics.completedSessions).toBe(1);
    expect(perf.metrics.missedSessions).toBe(1);
    expect(perf.metrics.uniqueStudents).toBe(2);
    expect(perf.metrics.actualTrainingHours).toBe(1);
  });
});
