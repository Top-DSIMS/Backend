import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class MaintenanceService {
  constructor(private readonly prisma: PrismaService) {}

  async openWorkOrderAndLock(input: {
    vehicleId: string;
    triggerType: string;
    workshopName: string;
    description: string;
  }) {
    return this.prisma.client.$transaction(async (tx) => {
      const workOrder = await tx.workOrder.create({
        data: {
          vehicleId: input.vehicleId,
          triggerType: input.triggerType,
          workshopName: input.workshopName,
          description: input.description,
          status: 'OPEN',
        } as any,
      });

      await tx.vehicle.update({
        where: { id: input.vehicleId },
        data: { status: 'OUT_OF_SERVICE' } as any,
      });

      return workOrder;
    });
  }
}
