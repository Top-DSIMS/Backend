import { MaintenanceService } from '../../../../src/modules/maintenance/maintenance.service';

jest.mock('../../../../src/utils/reference-id', () => ({
  generateReferenceId: jest.fn().mockResolvedValue('SYN-WOR-00001'),
}));

describe('MaintenanceService', () => {
  it('opens a work order and marks vehicle OUT_OF_SERVICE inside a transaction', async () => {
    const tx = {
      workOrder: {
        create: jest.fn().mockResolvedValue({ id: 'wo-1' }),
      },
      vehicle: {
        findUnique: jest.fn().mockResolvedValue({
          status: 'ACTIVE',
          statusSubstate: 'AVAILABLE',
        }),
        update: jest
          .fn()
          .mockResolvedValue({ id: 'v-1', status: 'OUT_OF_SERVICE' }),
      },
      vehicleStatusHistory: { create: jest.fn() },
    };

    const prisma = {
      client: {
        $transaction: jest.fn(async (fn: (clientTx: typeof tx) => unknown) =>
          fn(tx),
        ),
      },
    } as any;

    const service = new MaintenanceService(prisma, {
      notifyMany: jest.fn(),
      registrarAndManagementIds: jest.fn(),
    } as any);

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
      data: { status: 'OUT_OF_SERVICE', statusSubstate: 'IN_WORKSHOP' },
    });
  });
});
