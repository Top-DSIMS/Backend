import crypto from 'node:crypto';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { generateReferenceId } from '../../utils/reference-id';
import { OpsNotifyService } from '../operations/ops-notify.service';
import {
  calculateWeeklyFuelAmount,
  DEFAULT_FUEL_ETB_PER_TRAINEE,
  weekBounds,
} from '../operations/ops.constants';
import {
  CreateFuelAllocationDto,
  CreateFuelExpenseDto,
  CreateFuelTopUpDto,
  GenerateWeeklyAllocationsDto,
  PayFuelAllocationDto,
  ReviewFuelTopUpDto,
} from './dto/fuel.dto';
import {
  toCsv,
  toExcelXml,
  toPdf,
  type ExportFormat,
} from '../reports/report-export.util';

@Injectable()
export class FuelService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notify?: OpsNotifyService,
  ) {}

  calculateEntitlement(params: {
    previousOdometerKm: number;
    currentOdometerKm: number;
    baselineKmPerLiter: number;
    requestedLiters: number;
    receiptBuffer: Buffer;
    gaugeBuffer: Buffer;
  }) {
    if (!params.receiptBuffer.length || !params.gaugeBuffer.length) {
      throw new BadRequestException(
        'Receipt photo and fuel gauge photo are required',
      );
    }
    if (params.currentOdometerKm < params.previousOdometerKm) {
      throw new BadRequestException(
        'Current odometer cannot be lower than previous odometer',
      );
    }

    const deltaKm = params.currentOdometerKm - params.previousOdometerKm;
    const expectedLiters = Number(
      (deltaKm / params.baselineKmPerLiter).toFixed(2),
    );
    const variancePct =
      expectedLiters === 0
        ? 0
        : Number(
            (
              (Math.abs(params.requestedLiters - expectedLiters) /
                expectedLiters) *
              100
            ).toFixed(2),
          );

    return {
      deltaKm,
      expectedLiters,
      variancePct,
      flaggedOver15Pct: variancePct > 15,
      receiptSha256: crypto
        .createHash('sha256')
        .update(params.receiptBuffer)
        .digest('hex'),
      gaugeSha256: crypto
        .createHash('sha256')
        .update(params.gaugeBuffer)
        .digest('hex'),
    };
  }

  async generateWeeklyAllocations(
    dto: GenerateWeeklyAllocationsDto,
    actorUserId: string,
  ) {
    const { weekStart, weekEnd } = weekBounds(dto.weekStart);
    const amountPerTrainee =
      dto.amountPerTrainee ?? DEFAULT_FUEL_ETB_PER_TRAINEE;
    const trainers = await this.prisma.client.trainerProfile.findMany({
      where: { deletedAt: null, isActive: true },
      select: { userId: true },
    });

    const created = [];
    for (const trainer of trainers) {
      const existing = await this.prisma.client.fuelWeeklyAllocation.findUnique(
        {
          where: {
            trainerUserId_weekStart: {
              trainerUserId: trainer.userId,
              weekStart,
            },
          },
        },
      );
      if (existing) {
        created.push(existing);
        continue;
      }
      created.push(
        await this.createAllocation(
          {
            trainerUserId: trainer.userId,
            weekStart: weekStart.toISOString(),
            amountPerTrainee,
          },
          actorUserId,
        ),
      );
    }
    return { weekStart, weekEnd, allocations: created };
  }

  async createAllocation(dto: CreateFuelAllocationDto, actorUserId: string) {
    const { weekStart, weekEnd } = weekBounds(dto.weekStart);
    const trainer = await this.prisma.client.user.findUnique({
      where: { id: dto.trainerUserId },
    });
    if (!trainer) throw new NotFoundException('Trainer user not found');

    const traineeCount =
      dto.traineeCount ??
      (await this.countAssignedTrainees(dto.trainerUserId, weekStart, weekEnd));
    const amountPerTrainee =
      dto.amountPerTrainee ?? DEFAULT_FUEL_ETB_PER_TRAINEE;
    const allocatedAmount = calculateWeeklyFuelAmount(
      traineeCount,
      amountPerTrainee,
    );

    const existing = await this.prisma.client.fuelWeeklyAllocation.findUnique({
      where: {
        trainerUserId_weekStart: {
          trainerUserId: dto.trainerUserId,
          weekStart,
        },
      },
    });
    if (existing) {
      throw new ConflictException(
        'A weekly allocation already exists for this trainer',
      );
    }

    const referenceId = await generateReferenceId(
      this.prisma.client,
      'fuelWeeklyAllocation',
      'FAL',
    );

    return this.prisma.client.fuelWeeklyAllocation.create({
      data: {
        referenceId,
        trainerUserId: dto.trainerUserId,
        weekStart,
        weekEnd,
        traineeCount,
        amountPerTrainee,
        allocatedAmount,
        remainingAmount: allocatedAmount,
        createdById: actorUserId,
        notes: dto.notes,
        status: 'PAID',
        paidAt: new Date(),
      },
    });
  }

  listAllocations(filters: { trainerUserId?: string; weekStart?: string }) {
    const bounds = filters.weekStart ? weekBounds(filters.weekStart) : null;
    return this.prisma.client.fuelWeeklyAllocation.findMany({
      where: {
        trainerUserId: filters.trainerUserId,
        weekStart: bounds?.weekStart,
      },
      include: {
        trainer: { select: { id: true, firstName: true, lastName: true } },
        topUps: true,
        expenses: true,
      },
      orderBy: { weekStart: 'desc' },
    });
  }

  async getAllocation(id: string) {
    const row = await this.prisma.client.fuelWeeklyAllocation.findUnique({
      where: { id },
      include: { topUps: true, expenses: true, trainer: true },
    });
    if (!row) throw new NotFoundException('Fuel allocation not found');
    return row;
  }

  async payAllocation(
    id: string,
    dto: PayFuelAllocationDto,
    actorUserId: string,
  ) {
    const allocation = await this.getAllocation(id);
    const updated = await this.prisma.client.fuelWeeklyAllocation.update({
      where: { id },
      data: {
        status: 'PAID',
        telebirrReference: dto.telebirrReference,
        paidAt: allocation.paidAt ?? new Date(),
      },
    });
    await this.notify?.notifyUser(
      allocation.trainerUserId,
      'Weekly fuel allocation paid',
      `Your weekly fuel allocation of ${allocation.allocatedAmount} ETB was paid via Telebirr (${dto.telebirrReference}).`,
      'FUEL_REQUEST',
      id,
      actorUserId,
    );
    return updated;
  }

  async requestTopUp(trainerUserId: string, dto: CreateFuelTopUpDto) {
    const allocation = dto.allocationId
      ? await this.getAllocation(dto.allocationId)
      : await this.currentPaidAllocation(trainerUserId);
    if (allocation.trainerUserId !== trainerUserId) {
      throw new ForbiddenException(
        'You can only request fuel for your allocation',
      );
    }
    if (Number(allocation.remainingAmount) > 0 && !dto.allocationId) {
      // MD: additional fuel when allocated amount is exhausted. Allow if remaining is low.
    }
    if (Number(allocation.remainingAmount) > 0) {
      throw new BadRequestException(
        'Additional fuel can be requested after the weekly allocation is exhausted',
      );
    }

    const referenceId = await generateReferenceId(
      this.prisma.client,
      'fuelTopUpRequest',
      'FTP',
    );
    const request = await this.prisma.client.fuelTopUpRequest.create({
      data: {
        referenceId,
        allocationId: allocation.id,
        trainerUserId,
        vehicleId: dto.vehicleId,
        requestedAmount: dto.requestedAmount,
        reason: dto.reason,
      },
    });

    const reviewers = (await this.notify?.registrarAndManagementIds()) ?? [];
    await this.notify?.notifyMany(
      reviewers,
      'Additional fuel request',
      `A trainer requested ${dto.requestedAmount} ETB additional fuel.`,
      'FUEL_REQUEST',
      request.id,
      trainerUserId,
    );
    return request;
  }

  listTopUps(filters: { trainerUserId?: string; status?: string }) {
    return this.prisma.client.fuelTopUpRequest.findMany({
      where: {
        trainerUserId: filters.trainerUserId,
        status: filters.status as never,
      },
      include: {
        trainer: { select: { id: true, firstName: true, lastName: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async reviewTopUp(
    id: string,
    approve: boolean,
    dto: ReviewFuelTopUpDto,
    actorUserId: string,
  ) {
    const request = await this.prisma.client.fuelTopUpRequest.findUnique({
      where: { id },
    });
    if (!request) throw new NotFoundException('Fuel top-up request not found');
    if (request.status !== 'SUBMITTED') {
      throw new ConflictException('Request has already been reviewed');
    }

    const updated = await this.prisma.client.fuelTopUpRequest.update({
      where: { id },
      data: {
        status: approve ? 'PAID' : 'REJECTED',
        reviewedById: actorUserId,
        reviewedAt: new Date(),
        reviewNote: dto.reviewNote,
        paidAt: approve ? new Date() : undefined,
      },
    });

    if (approve) {
      await this.prisma.client.fuelWeeklyAllocation.update({
        where: { id: request.allocationId },
        data: {
          allocatedAmount: { increment: request.requestedAmount },
          remainingAmount: { increment: request.requestedAmount },
        },
      });
    }

    await this.notify?.notifyUser(
      request.trainerUserId,
      approve ? 'Fuel request approved' : 'Fuel request rejected',
      approve
        ? `Your additional fuel request of ${request.requestedAmount} ETB was approved. The company will handle payment outside the system.`
        : `Your additional fuel request was rejected.${dto.reviewNote ? ` ${dto.reviewNote}` : ''}`,
      'FUEL_REQUEST',
      id,
      actorUserId,
    );
    return updated;
  }

  async payTopUp(id: string, dto: PayFuelAllocationDto, actorUserId: string) {
    const request = await this.prisma.client.fuelTopUpRequest.findUnique({
      where: { id },
    });
    if (!request) throw new NotFoundException('Fuel top-up request not found');
    if (request.status !== 'APPROVED' && request.status !== 'PAID') {
      throw new ConflictException('Only approved requests can be paid');
    }
    const alreadyCredited = request.status === 'PAID';
    const updated = await this.prisma.client.fuelTopUpRequest.update({
      where: { id },
      data: {
        status: 'PAID',
        telebirrReference: dto.telebirrReference,
        paidAt: request.paidAt ?? new Date(),
      },
    });
    if (!alreadyCredited) {
      await this.prisma.client.fuelWeeklyAllocation.update({
        where: { id: request.allocationId },
        data: {
          allocatedAmount: { increment: request.requestedAmount },
          remainingAmount: { increment: request.requestedAmount },
        },
      });
    }
    await this.notify?.notifyUser(
      request.trainerUserId,
      'Additional fuel paid',
      `Additional fuel of ${request.requestedAmount} ETB was paid via Telebirr (${dto.telebirrReference}).`,
      'FUEL_REQUEST',
      id,
      actorUserId,
    );
    return updated;
  }

  async recordExpense(trainerUserId: string, dto: CreateFuelExpenseDto) {
    const allocation = dto.allocationId
      ? await this.getAllocation(dto.allocationId)
      : await this.currentPaidAllocation(trainerUserId);
    if (allocation.status === 'CANCELLED') {
      throw new BadRequestException(
        'Fuel expenses cannot be recorded against a cancelled allocation',
      );
    }
    if (Number(allocation.remainingAmount) < dto.amount) {
      throw new BadRequestException('Expense exceeds remaining fuel balance');
    }
    const vehicle = await this.prisma.client.vehicle.findFirst({
      where: { id: dto.vehicleId, deletedAt: null },
    });
    if (!vehicle) throw new NotFoundException('Vehicle not found');

    const referenceId = await generateReferenceId(
      this.prisma.client,
      'fuelExpense',
      'FEX',
    );

    const [expense] = await this.prisma.client.$transaction([
      this.prisma.client.fuelExpense.create({
        data: {
          referenceId,
          allocationId: allocation.id,
          trainerUserId,
          vehicleId: dto.vehicleId,
          amount: dto.amount,
          liters: dto.liters,
          description: dto.description,
          receiptUrl: dto.receiptUrl,
        },
      }),
      this.prisma.client.fuelWeeklyAllocation.update({
        where: { id: allocation.id },
        data: {
          spentAmount: { increment: dto.amount },
          remainingAmount: { decrement: dto.amount },
        },
      }),
    ]);
    return expense;
  }

  listExpenses(filters: { trainerUserId?: string; vehicleId?: string }) {
    return this.prisma.client.fuelExpense.findMany({
      where: {
        trainerUserId: filters.trainerUserId,
        vehicleId: filters.vehicleId,
      },
      orderBy: { spentAt: 'desc' },
    });
  }

  async balances(trainerUserId?: string) {
    const allocations = await this.prisma.client.fuelWeeklyAllocation.findMany({
      where: trainerUserId ? { trainerUserId } : undefined,
      include: {
        trainer: { select: { id: true, firstName: true, lastName: true } },
      },
      orderBy: { weekStart: 'desc' },
    });
    return allocations.map((row) => ({
      allocationId: row.id,
      trainer: row.trainer,
      weekStart: row.weekStart,
      allocatedAmount: row.allocatedAmount,
      spentAmount: row.spentAmount,
      remainingAmount: row.remainingAmount,
      status: row.status,
      telebirrReference: row.telebirrReference,
    }));
  }

  async weeklyReport(weekStart?: string) {
    const bounds = weekBounds(weekStart);
    const allocations = await this.prisma.client.fuelWeeklyAllocation.findMany({
      where: { weekStart: bounds.weekStart },
      include: { expenses: true, topUps: true, trainer: true },
    });
    const spent = allocations.reduce(
      (sum, row) => sum + Number(row.spentAmount),
      0,
    );
    const allocated = allocations.reduce(
      (sum, row) => sum + Number(row.allocatedAmount),
      0,
    );
    return {
      weekStart: bounds.weekStart,
      weekEnd: bounds.weekEnd,
      allocated,
      spent,
      remaining: allocated - spent,
      allocations,
    };
  }

  async exportWeeklyReport(weekStart?: string, format: ExportFormat = 'CSV') {
    const report = await this.weeklyReport(weekStart);
    const rows = report.allocations.map((row) => ({
      trainer:
        `${row.trainer?.firstName ?? ''} ${row.trainer?.lastName ?? ''}`.trim() ||
        row.trainerUserId,
      weekStart: row.weekStart,
      allocatedAmount: row.allocatedAmount,
      spentAmount: row.spentAmount,
      remainingAmount: row.remainingAmount,
      status: row.status,
      telebirrReference: row.telebirrReference,
    }));
    if (format === 'EXCEL') {
      return {
        fileName: 'weekly-fuel.xls',
        contentType: 'application/vnd.ms-excel',
        body: Buffer.from(toExcelXml(rows), 'utf8'),
      };
    }
    if (format === 'PDF') {
      return {
        fileName: 'weekly-fuel.pdf',
        contentType: 'application/pdf',
        body: await toPdf('Weekly fuel expenditure', rows),
      };
    }
    if (format === 'JSON') {
      return {
        fileName: 'weekly-fuel.json',
        contentType: 'application/json',
        body: Buffer.from(JSON.stringify(report, null, 2), 'utf8'),
      };
    }
    return {
      fileName: 'weekly-fuel.csv',
      contentType: 'text/csv',
      body: Buffer.from(toCsv(rows), 'utf8'),
    };
  }

  private async currentPaidAllocation(trainerUserId: string) {
    const { weekStart } = weekBounds();
    const allocation = await this.prisma.client.fuelWeeklyAllocation.findFirst({
      where: { trainerUserId, weekStart, status: { not: 'CANCELLED' } },
    });
    if (!allocation) {
      throw new NotFoundException('No weekly fuel allocation for this week');
    }
    return allocation;
  }

  private async countAssignedTrainees(
    trainerUserId: string,
    weekStart: Date,
    weekEnd: Date,
  ) {
    const sessions = await this.prisma.client.trainingSession.findMany({
      where: {
        trainerUserId,
        status: { notIn: ['CANCELLED'] },
        startAt: { lt: weekEnd },
        endAt: { gt: weekStart },
      },
      select: { traineeUserId: true },
    });
    const traineeIds = [...new Set(sessions.map((s) => s.traineeUserId))];
    if (!traineeIds.length) return 0;
    const assigned = await this.prisma.client.enrollment.findMany({
      where: {
        deletedAt: null,
        status: { in: ['ENROLLED', 'IN_TRAINING'] },
        traineeProfile: { userId: { in: traineeIds } },
      },
      select: { traineeProfile: { select: { userId: true } } },
    });
    return new Set(assigned.map((row) => row.traineeProfile.userId)).size;
  }
}
