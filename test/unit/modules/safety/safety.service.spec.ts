import { SafetyService } from '../../../../src/modules/safety/safety.service';

describe('SafetyService', () => {
  it('grounds LEVEL_2 accidents in ACCIDENT_HOLD and computes photo hashes', async () => {
    const tx = {
      accidentReport: {
        create: jest.fn().mockResolvedValue({ id: 'acc-1' }),
      },
      vehicle: {
        update: jest
          .fn()
          .mockResolvedValue({ id: 'v-1', status: 'ACCIDENT_HOLD' }),
      },
      safetyReview: {
        create: jest.fn(),
        count: jest.fn(),
      },
    };

    const prisma = {
      client: {
        $transaction: jest.fn(async (fn: (clientTx: typeof tx) => unknown) =>
          fn(tx),
        ),
      },
    } as any;

    const service = new SafetyService(prisma);

    const res = await service.reportAccident({
      vehicleId: 'v-1',
      trainerId: 't-1',
      severityLevel: 'LEVEL_2',
      latitude: 9.0,
      longitude: 38.7,
      description: 'Side scrape',
      photos: [Buffer.from('img1')],
    });

    expect(res.vehicleState).toBe('ACCIDENT_HOLD');
    expect(res.photoHashes).toHaveLength(1);
    expect(prisma.client.$transaction).toHaveBeenCalledTimes(1);
    expect(tx.vehicle.update).toHaveBeenCalledWith({
      where: { id: 'v-1' },
      data: { status: 'ACCIDENT_HOLD' },
    });
  });

  it('activates trainer safety flag when confirmed fault count exceeds 2', async () => {
    const tx = {
      accidentReport: {
        create: jest.fn(),
      },
      vehicle: {
        update: jest.fn(),
      },
      safetyReview: {
        create: jest.fn().mockResolvedValue({ id: 'rev-3' }),
        count: jest.fn().mockResolvedValue(3),
      },
    };

    const prisma = {
      client: {
        $transaction: jest.fn(async (fn: (clientTx: typeof tx) => unknown) =>
          fn(tx),
        ),
      },
    } as any;

    const service = new SafetyService(prisma);

    const res = await service.reviewFault('acc-3', 't-1', 'FAULT_CONFIRMED');

    expect(res.isConfirmed).toBe(true);
    expect(res.confirmedCount).toBe(3);
    expect(res.safetyFlagActive).toBe(true);
    expect(prisma.client.$transaction).toHaveBeenCalledTimes(1);
  });
});
