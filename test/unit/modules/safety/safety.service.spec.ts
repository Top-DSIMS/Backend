import { SafetyService } from '../../../../src/modules/safety/safety.service';

jest.mock('../../../../src/utils/reference-id', () => ({
  generateReferenceId: jest.fn().mockResolvedValue('SYN-ACC-00001'),
}));

describe('SafetyService', () => {
  it('grounds LEVEL_2 accidents in ACCIDENT_HOLD and stores photos', async () => {
    const tx = {
      accidentReport: {
        create: jest.fn().mockResolvedValue({
          id: 'acc-1',
          status: 'SUBMITTED',
          photos: [],
        }),
      },
      vehicle: {
        update: jest.fn().mockResolvedValue({ id: 'v-1' }),
      },
      vehicleStatusHistory: { create: jest.fn() },
    };

    const prisma = {
      client: {
        vehicle: {
          findFirst: jest.fn().mockResolvedValue({
            id: 'v-1',
            plateNo: 'AA-123',
            status: 'ACTIVE',
            statusSubstate: 'AVAILABLE',
          }),
        },
        $transaction: jest.fn(async (fn: (clientTx: typeof tx) => unknown) =>
          fn(tx),
        ),
      },
    } as any;

    const notify = {
      registrarAndManagementIds: jest.fn().mockResolvedValue([]),
      notifyMany: jest.fn(),
      notifyVehicleUnavailable: jest.fn(),
    };

    const service = new SafetyService(prisma, notify as any);

    const res = await service.reportAccident({
      vehicleId: 'v-1',
      trainerUserId: 't-1',
      traineeUserId: 'stu-1',
      severity: 'LEVEL_2',
      gpsLat: 9.0,
      gpsLng: 38.7,
      description: 'Side scrape',
      photoUrls: ['https://files.local/acc.jpg'],
    });

    expect(res.vehicleState).toBe('ACCIDENT_HOLD');
    expect(prisma.client.$transaction).toHaveBeenCalledTimes(1);
    expect(tx.vehicle.update).toHaveBeenCalledWith({
      where: { id: 'v-1' },
      data: { status: 'OUT_OF_SERVICE', statusSubstate: 'ACCIDENT_HOLD' },
    });
  });

  it('activates trainer safety flag when confirmed fault count exceeds 2', async () => {
    const prisma = {
      client: {
        trainerProfile: {
          findFirst: jest.fn().mockResolvedValue({
            id: 'tp-1',
            accidentCount: 2,
            isSafetyFlagged: false,
          }),
          update: jest.fn(),
        },
        accidentReport: {
          update: jest.fn(),
        },
      },
    } as any;

    const service = new SafetyService(prisma, {} as any);
    const res = await service.reviewFault('acc-3', 't-1', 'FAULT_CONFIRMED');

    expect(res.isConfirmed).toBe(true);
    expect(res.confirmedCount).toBe(3);
    expect(res.safetyFlagActive).toBe(true);
  });
});
