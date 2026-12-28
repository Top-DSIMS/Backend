import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { evaluateFleetEligibility } from './fleet.rules';
import { AccidentReportStatus, WorkOrderStatus } from '@generated-client';

@Injectable()
export class FleetService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  listVehicles() {
    return this.prisma.client.vehicle.findMany({
      orderBy: { createdAt: 'desc' },
    });
  }

  async checkEligibility(vehicleId: string) {
    const vehicle = await this.prisma.client.vehicle.findUnique({
      where: { id: vehicleId },
    });
    if (!vehicle) throw new NotFoundException(`Vehicle ${vehicleId} not found`);

    const [inspection, openWorkOrders, openAccidents] = await Promise.all([
      this.prisma.client.preTripInspection.findFirst({
        where: { vehicleId },
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.client.workOrder.count({
        where: {
          vehicleId,
          status: {
            in: [
              WorkOrderStatus.OPENED,
              WorkOrderStatus.DIAGNOSED,
              WorkOrderStatus.APPROVED,
              WorkOrderStatus.IN_PROGRESS,
            ],
          },
        },
      }),
      this.prisma.client.accidentReport.count({
        where: {
          vehicleId,
          status: {
            in: [
              AccidentReportStatus.SUBMITTED,
              AccidentReportStatus.UNDER_REVIEW,
              AccidentReportStatus.CONFIRMED,
            ],
          },
        },
      }),
    ]);

    const result = evaluateFleetEligibility({
      status: String(vehicle.status),
      latestPreTripPassed: inspection
        ? Boolean((inspection as any).passed)
        : null,
      openWorkOrderCount: openWorkOrders,
      hasOpenAccidentHold: openAccidents > 0,
      lastServiceDate: (vehicle as any).lastServiceDate ?? null,
      lastServiceOdometerKm: Number(
        (vehicle as any).lastServiceOdometerKm ?? 0,
      ),
      currentOdometerKm: Number((vehicle as any).odometerKm ?? 0),
      insuranceExpiryDate: (vehicle as any).insuranceExpiryDate ?? null,
      registrationExpiryDate: (vehicle as any).registrationExpiryDate ?? null,
      roadworthinessExpiryDate:
        (vehicle as any).roadworthinessExpiryDate ?? null,
      now: new Date(),
    });

    return { vehicleId, ...result };
  }

  async assignVehicle(
    actorId: string,
    vehicleId: string,
    trainerId: string,
    reason?: string,
  ) {
    const eligibility = await this.checkEligibility(vehicleId);
    if (!eligibility.schedulable) {
      throw new BadRequestException({
        message: 'Vehicle not eligible for assignment',
        reasons: eligibility.reasons,
      });
    }

    const updated = await this.prisma.client.vehicle.update({
      where: { id: vehicleId },
      data: { assignedTrainerId: trainerId, status: 'ASSIGNED' } as any,
    });

    await (this.audit as any).record?.({
      actorId,
      action: 'VEHICLE_ASSIGNED',
      entityType: 'Vehicle',
      entityId: vehicleId,
      metadata: { trainerId, reason },
    });

    return updated;
  }
}
