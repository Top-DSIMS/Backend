import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  MaintenanceType,
  VehicleStatus,
  VehicleSubstatus,
  WorkOrderStatus,
} from '../../../prisma/generated/client';
import { PrismaService } from '../../prisma/prisma.service';
import { generateReferenceId } from '../../utils/reference-id';
import { OpsNotifyService } from '../operations/ops-notify.service';
import {
  applyVehicleState,
  findVehicleBlocker,
  OPEN_WORK_ORDER_STATUSES,
  stateAfterCancelledWorkOrder,
} from '../operations/vehicle-availability.util';
import {
  CompleteWorkOrderDto,
  CreateMaintenanceRecordDto,
  CreateWorkOrderDto,
  ClearWorkOrderDto,
  UpdateWorkOrderDto,
} from './dto/maintenance.dto';

@Injectable()
export class MaintenanceService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notify: OpsNotifyService,
  ) {}

  async openWorkOrderAndLock(input: {
    vehicleId: string;
    triggerType?: string;
    type?: MaintenanceType;
    workshopName?: string;
    serviceProvider?: string;
    description?: string;
    estimate?: number;
    createdById?: string;
  }) {
    const type =
      input.type ??
      (input.triggerType === 'EMERGENCY' || input.triggerType === 'ACCIDENT'
        ? MaintenanceType.CORRECTIVE
        : MaintenanceType.SCHEDULED);
    if (!input.workshopName?.trim() || !input.description?.trim()) {
      throw new BadRequestException(
        'Workshop name and service description are required',
      );
    }

    return this.prisma.client.$transaction(async (tx) => {
      const vehicle = await tx.vehicle.findUnique({
        where: { id: input.vehicleId },
      });
      if (!vehicle || vehicle.deletedAt) {
        throw new NotFoundException('Vehicle not found');
      }
      if (vehicle.status === VehicleStatus.RETIRED) {
        throw new ConflictException('Vehicle is retired');
      }
      const referenceId = await generateReferenceId(
        tx as unknown as typeof this.prisma.client,
        'workOrder',
        'WOR',
      );
      const workOrder = await tx.workOrder.create({
        data: {
          referenceId,
          vehicleId: input.vehicleId,
          type,
          status: WorkOrderStatus.OPENED,
          workshopName: input.workshopName,
          serviceProvider: input.serviceProvider,
          description: input.description,
          estimate: input.estimate,
          createdById: input.createdById,
        },
      });

      await tx.vehicle.update({
        where: { id: input.vehicleId },
        data: {
          status: VehicleStatus.OUT_OF_SERVICE,
          statusSubstate: VehicleSubstatus.IN_WORKSHOP,
        },
      });
      await tx.vehicleStatusHistory.create({
        data: {
          vehicleId: input.vehicleId,
          fromStatus: vehicle.status,
          toStatus: VehicleStatus.OUT_OF_SERVICE,
          fromSubstate: vehicle.statusSubstate,
          toSubstate: VehicleSubstatus.IN_WORKSHOP,
          reason: input.description ?? 'Maintenance work order opened',
          actorUserId: input.createdById,
          isSystem: !input.createdById,
        },
      });
      return workOrder;
    });
  }

  async createWorkOrder(dto: CreateWorkOrderDto, actorUserId: string) {
    const workOrder = await this.openWorkOrderAndLock({
      vehicleId: dto.vehicleId,
      type: dto.type,
      workshopName: dto.workshopName,
      serviceProvider: dto.serviceProvider,
      description: dto.description,
      estimate: dto.estimate,
      createdById: actorUserId,
    });
    const reviewers = await this.notify.registrarAndManagementIds();
    await this.notify.notifyMany(
      reviewers,
      'Maintenance work order opened',
      `Work order ${workOrder.referenceId} locked a vehicle for workshop service.`,
      'WORK_ORDER',
      workOrder.id,
      actorUserId,
    );
    const vehicle = await this.prisma.client.vehicle.findUnique({
      where: { id: dto.vehicleId },
      select: { id: true, plateNo: true },
    });
    if (vehicle) {
      await this.notify.notifyVehicleUnavailable(
        vehicle.id,
        vehicle.plateNo,
        'IN_WORKSHOP',
      );
    }
    return workOrder;
  }

  listWorkOrders(vehicleId?: string) {
    return this.prisma.client.workOrder.findMany({
      where: vehicleId ? { vehicleId } : undefined,
      include: { vehicle: { select: { id: true, plateNo: true } } },
      orderBy: { openedAt: 'desc' },
    });
  }

  async getWorkOrder(id: string) {
    const row = await this.prisma.client.workOrder.findUnique({
      where: { id },
      include: { records: true, vehicle: true },
    });
    if (!row) throw new NotFoundException('Work order not found');
    return row;
  }

  /**
   * Edits an open work order. Completing and clearing have their own endpoints
   * because they require a service record and an inspection. Cancelling releases
   * the vehicle unless something else still holds it.
   */
  async updateWorkOrder(
    id: string,
    dto: UpdateWorkOrderDto,
    actorUserId: string,
  ) {
    if (dto.status === WorkOrderStatus.COMPLETED) {
      throw new BadRequestException(
        'Use the complete action to finish a work order',
      );
    }
    if (dto.status === WorkOrderStatus.CLEARED) {
      throw new BadRequestException(
        'Use the clear action to return the vehicle to training',
      );
    }
    const existing = await this.getWorkOrder(id);

    return this.prisma.client.$transaction(async (tx) => {
      // The status condition makes a concurrent complete/cancel lose cleanly.
      const { count } = await tx.workOrder.updateMany({
        where: { id, status: { in: OPEN_WORK_ORDER_STATUSES } },
        data: {
          status: dto.status,
          workshopName: dto.workshopName,
          serviceProvider: dto.serviceProvider,
          description: dto.description,
          actualCost: dto.actualCost,
        },
      });
      if (count === 0) {
        throw new ConflictException('Work order is already closed');
      }
      if (dto.status === WorkOrderStatus.CANCELLED) {
        const state = await stateAfterCancelledWorkOrder(
          tx,
          existing.vehicleId,
          id,
        );
        await applyVehicleState(
          tx,
          existing.vehicleId,
          state,
          `Work order ${existing.referenceId} cancelled`,
          actorUserId,
        );
      }
      return tx.workOrder.findUniqueOrThrow({
        where: { id },
        include: { vehicle: true },
      });
    });
  }

  async completeWorkOrder(
    id: string,
    dto: CompleteWorkOrderDto,
    actorUserId: string,
  ) {
    const workOrder = await this.getWorkOrder(id);
    if (!OPEN_WORK_ORDER_STATUSES.includes(workOrder.status)) {
      throw new ConflictException('Work order is already closed');
    }

    if (dto.cost == null) {
      throw new BadRequestException('Maintenance cost is required');
    }
    const serviceDate = dto.serviceDate
      ? new Date(dto.serviceDate)
      : new Date();
    const recordRef = await generateReferenceId(
      this.prisma.client,
      'maintenanceRecord',
      'MNT',
    );

    await this.prisma.client.$transaction(async (tx) => {
      const { count } = await tx.workOrder.updateMany({
        where: { id, status: { in: OPEN_WORK_ORDER_STATUSES } },
        data: {
          status: WorkOrderStatus.COMPLETED,
          completedAt: new Date(),
          actualCost: dto.cost ?? workOrder.actualCost,
        },
      });
      if (count === 0) {
        throw new ConflictException('Work order is already closed');
      }
      await tx.maintenanceRecord.create({
        data: {
          referenceId: recordRef,
          vehicleId: workOrder.vehicleId,
          workOrderId: id,
          type: workOrder.type,
          serviceDate,
          nextDueDate: dto.nextDueDate ? new Date(dto.nextDueDate) : undefined,
          nextDueOdo: dto.nextDueOdo,
          odometerAtService: dto.odometerAtService,
          serviceNotes: dto.serviceNotes,
          workshopName: workOrder.workshopName,
          serviceProvider: workOrder.serviceProvider,
          cost: dto.cost,
        },
      });
      await tx.vehicle.update({
        where: { id: workOrder.vehicleId },
        data: {
          lastServiceDate: serviceDate,
          lastServiceOdo: dto.odometerAtService,
          nextServiceDueDate: dto.nextDueDate
            ? new Date(dto.nextDueDate)
            : undefined,
          nextServiceDueOdo: dto.nextDueOdo,
        },
      });
      await applyVehicleState(
        tx,
        workOrder.vehicleId,
        {
          status: VehicleStatus.OUT_OF_SERVICE,
          statusSubstate:
            (await findVehicleBlocker(tx, workOrder.vehicleId)) ??
            VehicleSubstatus.NEEDS_INSPECTION,
        },
        `Work order ${workOrder.referenceId} completed`,
        actorUserId,
      );
    });

    const reviewers = await this.notify.registrarAndManagementIds();
    await this.notify.notifyMany(
      reviewers,
      'Maintenance completed — inspection required',
      `Work order ${workOrder.referenceId} is complete and the vehicle needs inspection before returning to training.`,
      'WORK_ORDER',
      id,
      actorUserId,
    );
    return this.getWorkOrder(id);
  }

  async clearWorkOrder(
    id: string,
    actorUserId: string,
    dto: ClearWorkOrderDto,
  ) {
    const workOrder = await this.getWorkOrder(id);
    if (workOrder.status !== WorkOrderStatus.COMPLETED) {
      throw new ConflictException(
        'Vehicle can return to service only after maintenance is completed',
      );
    }
    if (!dto.inspectionNotes?.trim()) {
      throw new BadRequestException(
        'Inspection notes are required before the vehicle can return to training',
      );
    }

    await this.prisma.client.$transaction(async (tx) => {
      const { count } = await tx.workOrder.updateMany({
        where: { id, status: WorkOrderStatus.COMPLETED },
        data: {
          status: WorkOrderStatus.CLEARED,
          clearedAt: new Date(),
          inspectionNotes: dto.inspectionNotes.trim(),
          inspectedAt: new Date(),
          inspectedById: actorUserId,
        },
      });
      if (count === 0) {
        throw new ConflictException('Work order is already closed');
      }
      await tx.maintenanceRecord.updateMany({
        where: { workOrderId: id },
        data: { clearedById: actorUserId },
      });
      const blocker = await findVehicleBlocker(tx, workOrder.vehicleId, {
        workOrderId: id,
      });
      await applyVehicleState(
        tx,
        workOrder.vehicleId,
        blocker
          ? { status: VehicleStatus.OUT_OF_SERVICE, statusSubstate: blocker }
          : {
              status: VehicleStatus.ACTIVE,
              statusSubstate: VehicleSubstatus.AVAILABLE,
            },
        'Maintenance inspected and cleared',
        actorUserId,
      );
    });
    return this.getWorkOrder(id);
  }

  async createRecord(dto: CreateMaintenanceRecordDto, actorUserId: string) {
    const vehicle = await this.prisma.client.vehicle.findFirst({
      where: { id: dto.vehicleId, deletedAt: null },
    });
    if (!vehicle) throw new NotFoundException('Vehicle not found');
    if (
      !dto.workshopName?.trim() ||
      !dto.serviceNotes?.trim() ||
      dto.cost == null
    ) {
      throw new BadRequestException(
        'Workshop, service description and cost are required',
      );
    }

    const referenceId = await generateReferenceId(
      this.prisma.client,
      'maintenanceRecord',
      'MNT',
    );
    const record = await this.prisma.client.maintenanceRecord.create({
      data: {
        referenceId,
        vehicleId: dto.vehicleId,
        type: dto.type,
        serviceDate: new Date(dto.serviceDate),
        nextDueDate: dto.nextDueDate ? new Date(dto.nextDueDate) : undefined,
        nextDueOdo: dto.nextDueOdo,
        odometerAtService: dto.odometerAtService,
        serviceNotes: dto.serviceNotes,
        workshopName: dto.workshopName,
        serviceProvider: dto.serviceProvider,
        cost: dto.cost,
        clearedById: actorUserId,
      },
    });

    const nextDue = dto.nextDueDate ? new Date(dto.nextDueDate) : undefined;
    const shouldLock =
      dto.type === MaintenanceType.CORRECTIVE ||
      dto.type === MaintenanceType.ACCIDENT_REPAIR;
    await this.prisma.client.vehicle.update({
      where: { id: dto.vehicleId },
      data: {
        lastServiceDate: new Date(dto.serviceDate),
        lastServiceOdo: dto.odometerAtService,
        nextServiceDueDate: nextDue,
        nextServiceDueOdo: dto.nextDueOdo,
        ...(shouldLock
          ? {
              status: VehicleStatus.OUT_OF_SERVICE,
              statusSubstate: VehicleSubstatus.NEEDS_INSPECTION,
            }
          : nextDue && nextDue <= new Date()
            ? { statusSubstate: VehicleSubstatus.SERVICE_OVERDUE }
            : {}),
      },
    });
    if (shouldLock) {
      await this.prisma.client.vehicleStatusHistory.create({
        data: {
          vehicleId: dto.vehicleId,
          fromStatus: vehicle.status,
          toStatus: VehicleStatus.OUT_OF_SERVICE,
          fromSubstate: vehicle.statusSubstate,
          toSubstate: VehicleSubstatus.NEEDS_INSPECTION,
          reason: 'Corrective or accident maintenance recorded',
          actorUserId,
        },
      });
    }
    return record;
  }

  listRecords(vehicleId?: string) {
    return this.prisma.client.maintenanceRecord.findMany({
      where: vehicleId ? { vehicleId } : undefined,
      include: { vehicle: { select: { id: true, plateNo: true } } },
      orderBy: { serviceDate: 'desc' },
    });
  }

  async dueVehicles() {
    const now = new Date();
    const monthEnd = new Date(now.getFullYear(), now.getMonth() + 1, 0);
    return this.prisma.client.vehicle.findMany({
      where: {
        deletedAt: null,
        OR: [
          { nextServiceDueDate: { lte: monthEnd } },
          { statusSubstate: VehicleSubstatus.SERVICE_OVERDUE },
          { statusSubstate: VehicleSubstatus.IN_WORKSHOP },
        ],
      },
      orderBy: { nextServiceDueDate: 'asc' },
    });
  }
}
