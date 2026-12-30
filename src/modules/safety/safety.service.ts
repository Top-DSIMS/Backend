import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  AccidentReportStatus,
  AccidentSeverity,
  VehicleStatus,
  VehicleSubstatus,
} from '../../../prisma/generated/client';
import { PrismaService } from '../../prisma/prisma.service';
import { generateReferenceId } from '../../utils/reference-id';
import { OpsNotifyService } from '../operations/ops-notify.service';
import {
  ClearAccidentVehicleDto,
  CreateAccidentReportDto,
  UpdateAccidentReportDto,
} from './dto/safety.dto';

const MD_STATUS: Record<string, string> = {
  SUBMITTED: 'Open',
  UNDER_REVIEW: 'Under Investigation',
  CONFIRMED: 'Under Investigation',
  DISMISSED: 'Resolved',
  CLOSED: 'Resolved',
};

@Injectable()
export class SafetyService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notify: OpsNotifyService,
  ) {}

  async reportAccident(
    input: CreateAccidentReportDto & {
      trainerUserId: string;
      photos?: Buffer[];
    },
  ) {
    const vehicle = await this.prisma.client.vehicle.findFirst({
      where: { id: input.vehicleId, deletedAt: null },
    });
    if (!vehicle) throw new NotFoundException('Vehicle not found');
    if (!input.photoUrls?.length && !input.photos?.length) {
      throw new ConflictException('At least one accident photo is required');
    }
    if (!input.traineeUserId) {
      throw new ConflictException('The involved student is required');
    }

    const referenceId = await generateReferenceId(
      this.prisma.client,
      'accidentReport',
      'ACC',
    );

    const holdVehicle =
      input.severity === AccidentSeverity.LEVEL_2 ||
      input.severity === AccidentSeverity.LEVEL_3;

    const report = await this.prisma.client.$transaction(async (tx) => {
      const created = await tx.accidentReport.create({
        data: {
          referenceId,
          vehicleId: input.vehicleId,
          trainerUserId: input.trainerUserId,
          traineeUserId: input.traineeUserId,
          sessionId: input.sessionId,
          gpsLat: input.gpsLat,
          gpsLng: input.gpsLng,
          severity: input.severity,
          status: AccidentReportStatus.SUBMITTED,
          description: input.description,
          damageInfo: input.damageInfo,
          actionsTaken: input.actionsTaken,
          injury: input.injury ?? false,
          policeRef: input.policeRef,
          occurredAt: input.occurredAt
            ? new Date(input.occurredAt)
            : new Date(),
          photos: input.photoUrls?.length
            ? {
                create: input.photoUrls.map((fileUrl, sortOrder) => ({
                  fileUrl,
                  sortOrder,
                })),
              }
            : undefined,
        },
        include: { photos: true, vehicle: true },
      });

      if (holdVehicle) {
        await tx.vehicle.update({
          where: { id: input.vehicleId },
          data: {
            status: VehicleStatus.OUT_OF_SERVICE,
            statusSubstate: VehicleSubstatus.ACCIDENT_HOLD,
          },
        });
        await tx.vehicleStatusHistory.create({
          data: {
            vehicleId: input.vehicleId,
            fromStatus: vehicle.status,
            toStatus: VehicleStatus.OUT_OF_SERVICE,
            fromSubstate: vehicle.statusSubstate,
            toSubstate: VehicleSubstatus.ACCIDENT_HOLD,
            reason: `Accident ${referenceId} reported`,
            actorUserId: input.trainerUserId,
          },
        });
      }
      return created;
    });

    const reviewers = await this.notify.registrarAndManagementIds();
    await this.notify.notifyMany(
      reviewers,
      'Accident reported',
      `Accident ${referenceId} was reported for vehicle ${vehicle.plateNo}.`,
      'ACCIDENT',
      report.id,
      input.trainerUserId,
    );
    if (holdVehicle) {
      await this.notify.notifyVehicleUnavailable(
        vehicle.id,
        vehicle.plateNo,
        'ACCIDENT_HOLD',
      );
    }

    return {
      ...report,
      mdStatus: MD_STATUS[report.status],
      vehicleState: holdVehicle ? 'ACCIDENT_HOLD' : vehicle.statusSubstate,
      photoHashes: (input.photos ?? []).map(() => 'stored'),
    };
  }

  async listAccidents(vehicleId?: string) {
    const rows = await this.prisma.client.accidentReport.findMany({
      where: vehicleId ? { vehicleId } : undefined,
      include: {
        photos: true,
        vehicle: { select: { id: true, plateNo: true } },
        trainer: { select: { id: true, firstName: true, lastName: true } },
        trainee: { select: { id: true, firstName: true, lastName: true } },
      },
      orderBy: { occurredAt: 'desc' },
    });
    return rows.map((row) => ({ ...row, mdStatus: MD_STATUS[row.status] }));
  }

  async getAccident(id: string) {
    const row = await this.prisma.client.accidentReport.findUnique({
      where: { id },
      include: { photos: true, vehicle: true, trainer: true, trainee: true },
    });
    if (!row) throw new NotFoundException('Accident report not found');
    return { ...row, mdStatus: MD_STATUS[row.status] };
  }

  async updateAccident(
    id: string,
    dto: UpdateAccidentReportDto,
    actorUserId: string,
  ) {
    const existing = await this.getAccident(id);
    const updated = await this.prisma.client.accidentReport.update({
      where: { id },
      data: {
        status: dto.status,
        damageInfo: dto.damageInfo,
        actionsTaken: dto.actionsTaken,
        faultParty: dto.faultParty,
        insuranceClaimRef: dto.insuranceClaimRef,
        countsTowardFlag: dto.countsTowardFlag,
        confirmedById:
          dto.status === AccidentReportStatus.CONFIRMED
            ? actorUserId
            : undefined,
        confirmedAt:
          dto.status === AccidentReportStatus.CONFIRMED
            ? new Date()
            : undefined,
      },
    });

    if (dto.countsTowardFlag) {
      const profile = await this.prisma.client.trainerProfile.findUnique({
        where: { userId: existing.trainerUserId },
      });
      if (profile) {
        const confirmedCount = await this.prisma.client.accidentReport.count({
          where: {
            trainerUserId: existing.trainerUserId,
            countsTowardFlag: true,
          },
        });
        await this.prisma.client.trainerProfile.update({
          where: { id: profile.id },
          data: {
            accidentCount: confirmedCount,
            isSafetyFlagged: confirmedCount > 2,
            flaggedAt: confirmedCount > 2 ? new Date() : profile.flaggedAt,
            safetyFlagReason:
              confirmedCount > 2
                ? 'More than two confirmed at-fault accidents'
                : profile.safetyFlagReason,
          },
        });
      }
    }

    const parties = [existing.trainerUserId, existing.traineeUserId].filter(
      (id): id is string => Boolean(id),
    );
    await this.notify.notifyMany(
      parties,
      'Accident report updated',
      `Accident ${existing.referenceId} is now ${MD_STATUS[updated.status]}.`,
      'ACCIDENT',
      updated.id,
      actorUserId,
    );

    return { ...updated, mdStatus: MD_STATUS[updated.status] };
  }

  async holdVehicle(id: string, actorUserId: string) {
    const report = await this.getAccident(id);
    await this.prisma.client.vehicle.update({
      where: { id: report.vehicleId },
      data: {
        status: VehicleStatus.OUT_OF_SERVICE,
        statusSubstate: VehicleSubstatus.ACCIDENT_HOLD,
      },
    });
    await this.prisma.client.vehicleStatusHistory.create({
      data: {
        vehicleId: report.vehicleId,
        toStatus: VehicleStatus.OUT_OF_SERVICE,
        toSubstate: VehicleSubstatus.ACCIDENT_HOLD,
        reason: `Management hold after accident ${report.referenceId}`,
        actorUserId,
      },
    });
    await this.notify.notifyVehicleUnavailable(
      report.vehicleId,
      report.vehicle.plateNo,
      'ACCIDENT_HOLD',
    );
    return this.getAccident(id);
  }

  async clearVehicle(
    id: string,
    actorUserId: string,
    dto: ClearAccidentVehicleDto,
  ) {
    const report = await this.getAccident(id);
    if (!dto.inspectionNotes?.trim()) {
      throw new BadRequestException(
        'Inspection notes are required before the vehicle can return to training',
      );
    }
    if (
      report.status !== AccidentReportStatus.CLOSED &&
      report.status !== AccidentReportStatus.DISMISSED &&
      report.status !== AccidentReportStatus.CONFIRMED
    ) {
      throw new ConflictException(
        'Accident investigation must be resolved before the vehicle is cleared',
      );
    }
    await this.prisma.client.accidentReport.update({
      where: { id },
      data: {
        inspectionNotes: dto.inspectionNotes.trim(),
        inspectedAt: new Date(),
        inspectedById: actorUserId,
      },
    });

    const openOthers = await this.prisma.client.accidentReport.count({
      where: {
        vehicleId: report.vehicleId,
        id: { not: id },
        status: {
          in: [
            AccidentReportStatus.SUBMITTED,
            AccidentReportStatus.UNDER_REVIEW,
            AccidentReportStatus.CONFIRMED,
          ],
        },
      },
    });
    if (openOthers > 0) {
      throw new ConflictException(
        'Vehicle still has other open accident reports',
      );
    }

    await this.prisma.client.vehicle.update({
      where: { id: report.vehicleId },
      data: {
        status: VehicleStatus.ACTIVE,
        statusSubstate: VehicleSubstatus.AVAILABLE,
      },
    });
    await this.prisma.client.vehicleStatusHistory.create({
      data: {
        vehicleId: report.vehicleId,
        fromStatus: VehicleStatus.OUT_OF_SERVICE,
        toStatus: VehicleStatus.ACTIVE,
        fromSubstate: VehicleSubstatus.ACCIDENT_HOLD,
        toSubstate: VehicleSubstatus.AVAILABLE,
        reason: `Vehicle cleared after accident ${report.referenceId}`,
        actorUserId,
      },
    });
    return this.getAccident(id);
  }

  async reviewFault(reportId: string, trainerId: string, decision: string) {
    const isConfirmed =
      decision === 'FAULT_CONFIRMED' || decision === 'APPEAL_UPHELD';
    const profile = await this.prisma.client.trainerProfile.findFirst({
      where: { OR: [{ id: trainerId }, { userId: trainerId }] },
    });
    if (profile && isConfirmed) {
      const confirmedCount = profile.accidentCount + 1;
      await this.prisma.client.trainerProfile.update({
        where: { id: profile.id },
        data: {
          accidentCount: confirmedCount,
          isSafetyFlagged: confirmedCount > 2,
        },
      });
      await this.prisma.client.accidentReport.update({
        where: { id: reportId },
        data: {
          status: AccidentReportStatus.CONFIRMED,
          countsTowardFlag: true,
        },
      });
      return {
        reportId,
        trainerId,
        decision,
        isConfirmed,
        confirmedCount,
        safetyFlagActive: confirmedCount > 2,
      };
    }
    return {
      reportId,
      trainerId,
      decision,
      isConfirmed,
      confirmedCount: profile?.accidentCount ?? 0,
      safetyFlagActive: profile?.isSafetyFlagged ?? false,
    };
  }
}
