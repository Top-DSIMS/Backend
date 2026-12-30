import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  AccidentReportStatus,
  CustodyStatus,
  Prisma,
  VehicleStatus,
  VehicleSubstatus,
  WorkOrderStatus,
} from '../../../prisma/generated/client';
import { PrismaService } from '../../prisma/prisma.service';
import { generateReferenceId } from '../../utils/reference-id';
import { OpsNotifyService } from '../operations/ops-notify.service';
import { evaluateFleetEligibility, toMdVehicleStatus } from './fleet.rules';
import {
  AssignVehicleDto,
  CreateVehicleDocumentDto,
  CreateVehicleDto,
  ListVehiclesQueryDto,
  RecordVehicleLocationDto,
  ReplaceVehicleDto,
  UpdateVehicleDto,
} from './dto/fleet.dto';

const OPEN_WORK_ORDERS: WorkOrderStatus[] = [
  WorkOrderStatus.OPENED,
  WorkOrderStatus.DIAGNOSED,
  WorkOrderStatus.APPROVED,
  WorkOrderStatus.IN_PROGRESS,
];

const OPEN_ACCIDENTS: AccidentReportStatus[] = [
  AccidentReportStatus.SUBMITTED,
  AccidentReportStatus.UNDER_REVIEW,
  AccidentReportStatus.CONFIRMED,
];

@Injectable()
export class FleetService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notify: OpsNotifyService,
  ) {}

  async listVehicles(query: ListVehiclesQueryDto) {
    const vehicles = await this.prisma.client.vehicle.findMany({
      where: {
        deletedAt: null,
        branchId: query.branchId,
        status: query.status,
      },
      include: {
        assignments: {
          where: { custodyStatus: CustodyStatus.ASSIGNED },
          include: {
            trainerProfile: {
              select: { id: true, userId: true, referenceId: true },
            },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    const mapped = vehicles.map((vehicle) => this.withMdStatus(vehicle));
    if (!query.mdStatus) return mapped;
    return mapped.filter((v) => v.mdStatus === query.mdStatus);
  }

  async getVehicle(id: string) {
    const vehicle = await this.prisma.client.vehicle.findFirst({
      where: { id, deletedAt: null },
      include: {
        documents: { orderBy: { createdAt: 'desc' } },
        statusHistory: { orderBy: { createdAt: 'desc' }, take: 50 },
        assignments: {
          orderBy: { assignedDate: 'desc' },
          include: { trainerProfile: true },
        },
        locationPings: { orderBy: { recordedAt: 'desc' }, take: 1 },
      },
    });
    if (!vehicle) throw new NotFoundException(`Vehicle ${id} not found`);
    return this.withMdStatus(vehicle);
  }

  async createVehicle(dto: CreateVehicleDto, actorUserId: string) {
    const referenceId = await generateReferenceId(
      this.prisma.client,
      'vehicle',
      'VEH',
    );
    const vehicle = await this.prisma.client.vehicle.create({
      data: {
        referenceId,
        plateNo: dto.plateNo.trim().toUpperCase(),
        vin: dto.vin,
        make: dto.make,
        model: dto.model,
        vehicleType: dto.vehicleType,
        year: dto.year,
        color: dto.color,
        licenseClass: dto.licenseClass,
        transmission: dto.transmission,
        dualControl: dto.dualControl ?? true,
        baselineKmL: dto.baselineKmL ?? 12.5,
        fuelType: dto.fuelType,
        branchId: dto.branchId,
        insuranceExpiry: new Date(dto.insuranceExpiry),
        registrationExpiry: new Date(dto.registrationExpiry),
        roadworthyExpiry: dto.roadworthyExpiry
          ? new Date(dto.roadworthyExpiry)
          : undefined,
        nextServiceDueDate: (() => {
          const due = new Date();
          due.setDate(due.getDate() + 30);
          return due;
        })(),
      },
    });
    await this.prisma.client.vehicleStatusHistory.create({
      data: {
        vehicleId: vehicle.id,
        toStatus: vehicle.status,
        toSubstate: vehicle.statusSubstate,
        reason: 'Vehicle registered',
        actorUserId,
      },
    });
    return this.withMdStatus({ ...vehicle, assignments: [] });
  }

  async updateVehicle(id: string, dto: UpdateVehicleDto, actorUserId: string) {
    const existing = await this.requireVehicle(id);
    const updated = await this.prisma.client.vehicle.update({
      where: { id },
      data: {
        make: dto.make,
        model: dto.model,
        vehicleType: dto.vehicleType,
        year: dto.year,
        color: dto.color,
        licenseClass: dto.licenseClass,
        insuranceExpiry: dto.insuranceExpiry
          ? new Date(dto.insuranceExpiry)
          : undefined,
        registrationExpiry: dto.registrationExpiry
          ? new Date(dto.registrationExpiry)
          : undefined,
        roadworthyExpiry: dto.roadworthyExpiry
          ? new Date(dto.roadworthyExpiry)
          : undefined,
        status: dto.status,
        statusSubstate: dto.statusSubstate,
      },
    });
    if (dto.status || dto.statusSubstate) {
      await this.prisma.client.vehicleStatusHistory.create({
        data: {
          vehicleId: id,
          fromStatus: existing.status,
          toStatus: updated.status,
          fromSubstate: existing.statusSubstate,
          toSubstate: updated.statusSubstate,
          reason: 'Vehicle details updated',
          actorUserId,
        },
      });
      const becameUnavailable =
        updated.status !== VehicleStatus.ACTIVE ||
        updated.statusSubstate !== VehicleSubstatus.AVAILABLE;
      if (becameUnavailable) {
        await this.notify.notifyVehicleUnavailable(
          id,
          updated.plateNo,
          `${updated.status}/${updated.statusSubstate}`,
        );
      }
    }
    return this.getVehicle(id);
  }

  async retireVehicle(id: string, actorUserId: string) {
    const existing = await this.requireVehicle(id);
    await this.prisma.client.vehicle.update({
      where: { id },
      data: {
        status: VehicleStatus.RETIRED,
        retiredAt: new Date(),
        deletedAt: new Date(),
      },
    });
    await this.prisma.client.vehicleStatusHistory.create({
      data: {
        vehicleId: id,
        fromStatus: existing.status,
        toStatus: VehicleStatus.RETIRED,
        fromSubstate: existing.statusSubstate,
        toSubstate: existing.statusSubstate,
        reason: 'Vehicle retired',
        actorUserId,
      },
    });
    await this.notify.notifyVehicleUnavailable(id, existing.plateNo, 'RETIRED');
    return { retired: true, id };
  }

  async checkEligibility(vehicleId: string) {
    const vehicle = await this.requireVehicle(vehicleId);
    const now = new Date();
    const [inspection, openWorkOrders, openAccidents] = await Promise.all([
      this.prisma.client.preTripInspection.findFirst({
        where: { vehicleId },
        orderBy: { inspectedAt: 'desc' },
      }),
      this.prisma.client.workOrder.count({
        where: { vehicleId, status: { in: OPEN_WORK_ORDERS } },
      }),
      this.prisma.client.accidentReport.count({
        where: { vehicleId, status: { in: OPEN_ACCIDENTS } },
      }),
    ]);

    const result = evaluateFleetEligibility({
      status: String(vehicle.status),
      statusSubstate: String(vehicle.statusSubstate),
      latestPreTripPassed: inspection
        ? inspection.overallResult === 'PASS'
        : null,
      openWorkOrderCount: openWorkOrders,
      hasOpenAccidentHold:
        openAccidents > 0 ||
        vehicle.statusSubstate === VehicleSubstatus.ACCIDENT_HOLD,
      lastServiceDate: vehicle.lastServiceDate,
      lastServiceOdometerKm: Number(vehicle.lastServiceOdo ?? 0),
      currentOdometerKm: Number(vehicle.currentOdometer ?? 0),
      insuranceExpiryDate: vehicle.insuranceExpiry,
      registrationExpiryDate: vehicle.registrationExpiry,
      roadworthinessExpiryDate: vehicle.roadworthyExpiry,
      nextServiceDueDate: vehicle.nextServiceDueDate,
      now,
    });

    return {
      vehicleId,
      mdStatus: (await this.getVehicle(vehicleId)).mdStatus,
      ...result,
    };
  }

  async assertSchedulable(vehicleId: string) {
    const eligibility = await this.checkEligibility(vehicleId);
    if (!eligibility.schedulable) {
      throw new ConflictException({
        message: 'Vehicle cannot be scheduled',
        reasons: eligibility.reasons,
      });
    }
    return eligibility;
  }

  async assignVehicle(
    vehicleId: string,
    dto: AssignVehicleDto,
    actorUserId: string,
  ) {
    const eligibility = await this.checkEligibility(vehicleId);
    if (!eligibility.schedulable) {
      throw new BadRequestException({
        message: 'Vehicle not eligible for assignment',
        reasons: eligibility.reasons,
      });
    }

    const trainer = await this.prisma.client.trainerProfile.findFirst({
      where: { id: dto.trainerProfileId, deletedAt: null, isActive: true },
    });
    if (!trainer) {
      throw new NotFoundException(
        `Active trainer ${dto.trainerProfileId} not found`,
      );
    }

    const active = await this.prisma.client.assetDriverAssignment.findFirst({
      where: { vehicleId, custodyStatus: CustodyStatus.ASSIGNED },
    });
    if (active) {
      throw new ConflictException('Vehicle is already assigned');
    }

    const referenceId = await generateReferenceId(
      this.prisma.client,
      'assetDriverAssignment',
      'ADA',
    );
    const assignment = await this.prisma.client.assetDriverAssignment.create({
      data: {
        referenceId,
        vehicleId,
        trainerProfileId: dto.trainerProfileId,
        handoverOdo: dto.handoverOdo,
        custodyStatus: CustodyStatus.ASSIGNED,
      },
      include: { trainerProfile: true, vehicle: true },
    });

    await this.notify.notifyUser(
      trainer.userId,
      'Vehicle assigned',
      `Vehicle ${assignment.vehicle.plateNo} has been assigned to you.`,
      'VEHICLE',
      vehicleId,
      actorUserId,
    );

    return assignment;
  }

  async unassignVehicle(vehicleId: string, actorUserId: string) {
    const active = await this.prisma.client.assetDriverAssignment.findFirst({
      where: { vehicleId, custodyStatus: CustodyStatus.ASSIGNED },
      include: { trainerProfile: true, vehicle: true },
    });
    if (!active) throw new NotFoundException('No active assignment');

    const updated = await this.prisma.client.assetDriverAssignment.update({
      where: { id: active.id },
      data: { custodyStatus: CustodyStatus.RETURNED, returnedAt: new Date() },
    });

    await this.notify.notifyUser(
      active.trainerProfile.userId,
      'Vehicle unassigned',
      `Vehicle ${active.vehicle.plateNo} is no longer assigned to you.`,
      'VEHICLE',
      vehicleId,
      actorUserId,
    );
    return updated;
  }

  async replaceVehicle(
    vehicleId: string,
    dto: ReplaceVehicleDto,
    actorUserId: string,
  ) {
    if (vehicleId === dto.replacementVehicleId) {
      throw new BadRequestException('Replacement vehicle must be different');
    }
    const current = await this.prisma.client.assetDriverAssignment.findFirst({
      where: { vehicleId, custodyStatus: CustodyStatus.ASSIGNED },
    });
    if (!current) {
      throw new BadRequestException(
        'Current vehicle has no active trainer assignment',
      );
    }

    await this.unassignVehicle(vehicleId, actorUserId);
    const assignment = await this.assignVehicle(
      dto.replacementVehicleId,
      {
        trainerProfileId: current.trainerProfileId,
        reason: dto.reason ?? 'Unavailable vehicle replaced',
      },
      actorUserId,
    );

    const futureSessions = await this.prisma.client.trainingSession.findMany({
      where: {
        vehicleId,
        status: { in: ['SCHEDULED'] },
        startAt: { gte: new Date() },
      },
      select: {
        id: true,
        referenceId: true,
        traineeUserId: true,
        trainerUserId: true,
        startAt: true,
        endAt: true,
      },
    });

    for (const session of futureSessions) {
      const conflict = await this.prisma.client.trainingSession.findFirst({
        where: {
          id: { not: session.id },
          vehicleId: dto.replacementVehicleId,
          status: { in: ['SCHEDULED', 'CHECKED_IN'] },
          startAt: { lt: session.endAt },
          endAt: { gt: session.startAt },
        },
        select: { id: true },
      });
      if (conflict) {
        throw new ConflictException(
          'Replacement vehicle is already booked during a future session',
        );
      }
    }

    await this.prisma.client.trainingSession.updateMany({
      where: {
        vehicleId,
        status: { in: ['SCHEDULED'] },
        startAt: { gte: new Date() },
      },
      data: { vehicleId: dto.replacementVehicleId },
    });

    for (const session of futureSessions) {
      await this.notify.notifyUser(
        session.traineeUserId,
        'Training vehicle replaced',
        `Session ${session.referenceId} now uses a replacement vehicle.`,
        'VEHICLE',
        dto.replacementVehicleId,
        actorUserId,
      );
      await this.notify.notifyUser(
        session.trainerUserId,
        'Training vehicle replaced',
        `Session ${session.referenceId} now uses a replacement vehicle.`,
        'VEHICLE',
        dto.replacementVehicleId,
        actorUserId,
      );
    }

    return assignment;
  }

  async listReplacementCandidates(vehicleId: string) {
    const vehicle = await this.requireVehicle(vehicleId);
    const assignedIds = (
      await this.prisma.client.assetDriverAssignment.findMany({
        where: { custodyStatus: CustodyStatus.ASSIGNED },
        select: { vehicleId: true },
      })
    ).map((a) => a.vehicleId);

    const candidates = await this.prisma.client.vehicle.findMany({
      where: {
        id: { not: vehicleId, notIn: assignedIds },
        deletedAt: null,
        status: VehicleStatus.ACTIVE,
        statusSubstate: VehicleSubstatus.AVAILABLE,
        licenseClass: vehicle.licenseClass,
        ...(vehicle.branchId ? { branchId: vehicle.branchId } : {}),
      },
    });

    const eligible = [];
    for (const candidate of candidates) {
      const check = await this.checkEligibility(candidate.id);
      if (check.schedulable)
        eligible.push(this.withMdStatus({ ...candidate, assignments: [] }));
    }
    return eligible;
  }

  addDocument(vehicleId: string, dto: CreateVehicleDocumentDto) {
    return this.requireVehicle(vehicleId).then(async () => {
      if (!dto.fileUrl) {
        throw new BadRequestException(
          'Insurance and registration documents must include a PDF file URL',
        );
      }
      const path = dto.fileUrl.split('?')[0].toLowerCase();
      if (!path.endsWith('.pdf')) {
        throw new BadRequestException(
          'Insurance and registration documents must be uploaded as PDF files',
        );
      }
      const referenceId = await generateReferenceId(
        this.prisma.client,
        'vehicleDocument',
        'VDC',
      );
      const document = await this.prisma.client.vehicleDocument.create({
        data: {
          referenceId,
          vehicleId,
          type: dto.type,
          number: dto.number,
          expiry: dto.expiry ? new Date(dto.expiry) : undefined,
          fileUrl: dto.fileUrl,
          documentId: dto.documentId,
        },
      });

      const expiryPatch: Prisma.VehicleUpdateInput = {};
      if (dto.type === 'INSURANCE' && dto.expiry) {
        expiryPatch.insuranceExpiry = new Date(dto.expiry);
      }
      if (dto.type === 'REGISTRATION' && dto.expiry) {
        expiryPatch.registrationExpiry = new Date(dto.expiry);
      }
      if (dto.type === 'ROADWORTHINESS' && dto.expiry) {
        expiryPatch.roadworthyExpiry = new Date(dto.expiry);
      }
      if (Object.keys(expiryPatch).length) {
        await this.prisma.client.vehicle.update({
          where: { id: vehicleId },
          data: expiryPatch,
        });
      }
      return document;
    });
  }

  listDocuments(vehicleId: string) {
    return this.prisma.client.vehicleDocument.findMany({
      where: { vehicleId },
      orderBy: { createdAt: 'desc' },
    });
  }

  async recordLocation(vehicleId: string, dto: RecordVehicleLocationDto) {
    await this.requireVehicle(vehicleId);
    return this.prisma.client.vehicleLocationPing.create({
      data: {
        vehicleId,
        latitude: dto.latitude,
        longitude: dto.longitude,
        speedKph: dto.speedKph,
        heading: dto.heading,
        source: dto.source ?? 'GPS',
      },
    });
  }

  async latestLocations() {
    const vehicles = await this.prisma.client.vehicle.findMany({
      where: { deletedAt: null, status: { not: VehicleStatus.RETIRED } },
      select: {
        id: true,
        plateNo: true,
        locationPings: { orderBy: { recordedAt: 'desc' }, take: 1 },
      },
    });
    return vehicles.map((v) => ({
      vehicleId: v.id,
      plateNo: v.plateNo,
      location: v.locationPings[0] ?? null,
    }));
  }

  async vehicleHistory(vehicleId: string) {
    await this.requireVehicle(vehicleId);
    const [statusHistory, assignments, documents] = await Promise.all([
      this.prisma.client.vehicleStatusHistory.findMany({
        where: { vehicleId },
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.client.assetDriverAssignment.findMany({
        where: { vehicleId },
        orderBy: { assignedDate: 'desc' },
        include: { trainerProfile: true },
      }),
      this.prisma.client.vehicleDocument.findMany({
        where: { vehicleId },
        orderBy: { createdAt: 'desc' },
      }),
    ]);
    return { statusHistory, assignments, documents };
  }

  async utilization(vehicleId?: string) {
    const where = vehicleId ? { vehicleId } : {};
    const [sessions, vehicles, completed] = await Promise.all([
      this.prisma.client.trainingSession.groupBy({
        by: ['vehicleId', 'status'],
        where,
        _count: { _all: true },
      }),
      this.prisma.client.vehicle.findMany({
        where: { deletedAt: null, ...(vehicleId ? { id: vehicleId } : {}) },
        select: { id: true, plateNo: true, status: true, statusSubstate: true },
      }),
      this.prisma.client.trainingSession.findMany({
        where: {
          ...(vehicleId ? { vehicleId } : {}),
          status: { in: ['COMPLETED', 'CHECKED_IN'] },
        },
        select: { vehicleId: true, startAt: true, endAt: true },
      }),
    ]);
    const hoursByVehicle = new Map<string, number>();
    for (const session of completed) {
      const hours =
        (session.endAt.getTime() - session.startAt.getTime()) / 3_600_000;
      hoursByVehicle.set(
        session.vehicleId,
        (hoursByVehicle.get(session.vehicleId) ?? 0) + hours,
      );
    }
    const utilization = vehicles.map((vehicle) => {
      const hours = Number((hoursByVehicle.get(vehicle.id) ?? 0).toFixed(2));
      return {
        ...vehicle,
        hoursUsed: hours,
        utilizationPct: Number(Math.min(100, (hours / 40) * 100).toFixed(1)),
      };
    });
    return { vehicles: utilization, sessions };
  }

  async expiringDocuments(days = 30) {
    const until = new Date();
    until.setDate(until.getDate() + days);
    return this.prisma.client.vehicle.findMany({
      where: {
        deletedAt: null,
        OR: [
          { insuranceExpiry: { lte: until } },
          { registrationExpiry: { lte: until } },
          { roadworthyExpiry: { lte: until } },
        ],
      },
      orderBy: { insuranceExpiry: 'asc' },
    });
  }

  private async requireVehicle(id: string) {
    const vehicle = await this.prisma.client.vehicle.findFirst({
      where: { id, deletedAt: null },
    });
    if (!vehicle) throw new NotFoundException(`Vehicle ${id} not found`);
    return vehicle;
  }

  private withMdStatus<
    T extends {
      status: string;
      statusSubstate: string;
      assignments?: Array<{ custodyStatus: string }>;
    },
  >(vehicle: T) {
    const assigned = (vehicle.assignments ?? []).some(
      (a) => a.custodyStatus === CustodyStatus.ASSIGNED,
    );
    return {
      ...vehicle,
      mdStatus: toMdVehicleStatus({
        status: vehicle.status,
        statusSubstate: vehicle.statusSubstate,
        assigned,
      }),
    };
  }
}
