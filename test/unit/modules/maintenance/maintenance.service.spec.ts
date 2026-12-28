import { MaintenanceService } from '../../../../src/modules/maintenance/maintenance.service';

describe('MaintenanceService', () => {
  it('opens a work order and marks vehicle OUT_OF_SERVICE inside a transaction', async () => {
    const tx = {
      workOrder: {
        create: jest.fn().mockResolvedValue({ id: 'wo-1' }),
      },
      vehicle: {
        update: jest
          .fn()
          .mockResolvedValue({ id: 'v-1', status: 'OUT_OF_SERVICE' }),
      },
    };

    const prisma = {
      client: {
        $transaction: jest.fn(async (fn: (clientTx: typeof tx) => unknown) =>
          fn(tx),
        ),
      },
    } as any;

    const service = new MaintenanceService(prisma);

    const wo = await service.openWorkOrderAndLock({
      vehicleId: 'v-1',
      triggerType: 'DAYS_180',
      workshopName: 'Top Garage',
      description: '180-day service',
    });

    expect(wo.id).toBe('wo-1');
    expect(prisma.client.$transaction).toHaveBeenCalledTimes(1);
    expect(tx.workOrder.create).toHaveBeenCalledTimes(1);
    expect(tx.vehicle.update).toHaveBeenCalledWith({
      where: { id: 'v-1' },
      data: { status: 'OUT_OF_SERVICE' },
    });
  });
});
