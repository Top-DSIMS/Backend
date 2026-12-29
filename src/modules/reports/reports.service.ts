import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma, type ReportType } from '../../../prisma/generated/client';
import { PrismaService } from '../../prisma/prisma.service';
import { generateReferenceId } from '../../utils/reference-id';
import { ReportsRepository } from './reports.repository';
import { RunReportDto } from './dto/run-report.dto';
import { CreateReportScheduleDto } from './dto/create-report-schedule.dto';
import { UpdateReportScheduleDto } from './dto/update-report-schedule.dto';
import type {
  ReportRunFilters,
  ReportScheduleFilters,
} from './reports.repository';

@Injectable()
export class ReportsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly repo: ReportsRepository,
  ) {}

  async managementDashboard() {
    const [
      enrollmentsTotal,
      enrollmentsByStatus,
      traineesTotal,
      trainersTotal,
      vehiclesTotal,
      invoicesTotal,
      invoicesPaid,
      invoicesOpen,
    ] = await Promise.all([
      this.prisma.client.enrollment.count(),
      this.prisma.client.enrollment.groupBy({
        by: ['status'],
        _count: { _all: true },
      }),
      this.prisma.client.traineeProfile.count(),
      this.prisma.client.trainerProfile.count(),
      this.prisma.client.vehicle.count(),
      this.prisma.client.invoice.count(),
      this.prisma.client.invoice.count({ where: { status: 'PAID' } }),
      this.prisma.client.invoice.count({ where: { status: 'OPEN' } }),
    ]);

    return {
      summaryCards: {
        enrollmentsTotal,
        traineesTotal,
        trainersTotal,
        vehiclesTotal,
        invoicesTotal,
        invoicesPaid,
        invoicesOpen,
      },
      enrollmentsByStatus: enrollmentsByStatus.map((r) => ({
        status: r.status,
        count: r._count._all,
      })),
    };
  }

  async registrarDashboard() {
    const [enrollmentsTotal, pendingDocuments, classesTotal] =
      await Promise.all([
        this.prisma.client.enrollment.count(),
        this.prisma.client.enrollment.count({
          where: { documentsStatus: 'PENDING' },
        }),
        this.prisma.client.trainingClass.count(),
      ]);
    return { enrollmentsTotal, pendingDocuments, classesTotal };
  }

  async trainerDashboard(trainerProfileId: string) {
    const profile = await this.prisma.client.trainerProfile.findUnique({
      where: { id: trainerProfileId },
      select: { userId: true },
    });
    if (!profile) {
      throw new NotFoundException(
        `Trainer profile ${trainerProfileId} not found`,
      );
    }

    const [sessionsTotal, sessionsCompleted] = await Promise.all([
      this.prisma.client.trainingSession.count({
        where: { trainerUserId: profile.userId },
      }),
      this.prisma.client.trainingSession.count({
        where: { trainerUserId: profile.userId, status: 'COMPLETED' },
      }),
    ]);
    return { trainerProfileId, sessionsTotal, sessionsCompleted };
  }

  async studentDashboard(traineeProfileId: string) {
    const enrollments = await this.prisma.client.enrollment.count({
      where: { traineeProfileId },
    });
    return { traineeProfileId, enrollments };
  }

  async runReport(type: ReportType, params: RunReportDto, userId?: string) {
    const referenceId = await generateReferenceId(
      this.prisma.client,
      'reportRun',
      'REP',
    );
    const resultSummary = await this.buildReport(type, params);
    const parameters: Prisma.InputJsonObject = {
      scope: params.scope ?? null,
      dateFrom: params.dateFrom ?? null,
      dateTo: params.dateTo ?? null,
      format: params.format ?? 'JSON',
    };

    return this.repo.createRun({
      referenceId,
      reportType: type,
      requestedById: userId ?? null,
      scope: params.scope ?? null,
      parameters,
      status: 'COMPLETED',
      // Aggregates are plain data; Decimal values serialize to strings.
      resultSummary: resultSummary as unknown as Prisma.InputJsonObject,
      format: params.format ?? 'JSON',
      completedAt: new Date(),
    });
  }

  private async buildReport(type: ReportType, params: RunReportDto) {
    const dateRange: { gte?: Date; lte?: Date } = {};
    if (params.dateFrom) dateRange.gte = new Date(params.dateFrom);
    if (params.dateTo) dateRange.lte = new Date(params.dateTo);
    const createdAtFilter = dateRange.gte || dateRange.lte ? dateRange : undefined;

    switch (type) {
      case 'ENROLLMENT_SUMMARY': {
        const byStatus = await this.prisma.client.enrollment.groupBy({
          by: ['status'],
          _count: { _all: true },
          where: { createdAt: createdAtFilter },
        });
        return {
          byStatus: byStatus.map((r) => ({
            status: r.status,
            count: r._count._all,
          })),
        };
      }
      case 'FINANCIAL_SUMMARY': {
        const invoices = await this.prisma.client.invoice.groupBy({
          by: ['status'],
          _count: { _all: true },
          _sum: { total: true },
        });
        return {
          invoices: invoices.map((r) => ({
            status: r.status,
            count: r._count._all,
            total: r._sum.total,
          })),
        };
      }
      case 'PAYMENT_OVERDUE': {
        const open = await this.prisma.client.invoice.findMany({
          where: { status: 'OPEN', createdAt: createdAtFilter },
          take: 100,
          orderBy: { createdAt: 'desc' },
        });
        return { invoices: open };
      }
      case 'ATTENDANCE_SUMMARY': {
        const count = await this.prisma.client.attendanceRecord.count({
          where: { createdAt: createdAtFilter },
        });
        return { attendanceRecords: count };
      }
      case 'TRAINING_UTILIZATION': {
        const sessions = await this.prisma.client.trainingSession.count({
          where: { createdAt: createdAtFilter },
        });
        return { sessions };
      }
      case 'FUEL_EXPENDITURE': {
        const requests = await this.prisma.client.fuelRequest.count({
          where: { createdAt: createdAtFilter },
        });
        return { fuelRequests: requests };
      }
      case 'MAINTENANCE_COMPLIANCE': {
        const workOrders = await this.prisma.client.workOrder.count({
          where: { createdAt: createdAtFilter },
        });
        return { workOrders };
      }
      case 'SAFETY_ACCIDENTS': {
        const accidents = await this.prisma.client.accidentReport.count({
          where: { createdAt: createdAtFilter },
        });
        return { accidents };
      }
      case 'STUDENT_PROGRESS': {
        const progress = await this.prisma.client.lessonProgress.count({
          where: { createdAt: createdAtFilter },
        });
        return { lessonProgressRecords: progress };
      }
      case 'TRAINER_PERFORMANCE': {
        const trainers = await this.prisma.client.trainerProfile.count();
        return { trainers };
      }
      case 'AUDIT_LOG': {
        const logs = await this.prisma.client.auditLog.count({
          where: { createdAt: createdAtFilter },
        });
        return { auditLogs: logs };
      }
      default:
        return {};
    }
  }

  async findRunById(id: string) {
    const run = await this.repo.findRunById(id);
    if (!run) throw new NotFoundException(`Report run ${id} not found`);
    return run;
  }

  async findRuns(filters: ReportRunFilters) {
    const { data, total } = await this.repo.findRuns(filters);
    return {
      data,
      total,
      limit: filters.limit,
      offset: filters.offset,
      page: Math.floor(filters.offset / filters.limit) + 1,
    };
  }

  async createSchedule(dto: CreateReportScheduleDto, userId?: string) {
    const referenceId = await generateReferenceId(
      this.prisma.client,
      'reportSchedule',
      'RSC',
    );
    return this.repo.createSchedule({
      referenceId,
      reportType: dto.reportType,
      frequency: dto.frequency ?? 'WEEKLY',
      cronExpression: dto.cronExpression ?? null,
      recipients: dto.recipients ?? [],
      filters: dto.filters ?? Prisma.JsonNull,
      isActive: dto.isActive ?? true,
      createdById: userId ?? null,
    });
  }

  async findSchedules(filters: ReportScheduleFilters) {
    const { data, total } = await this.repo.findSchedules(filters);
    return {
      data,
      total,
      limit: filters.limit,
      offset: filters.offset,
      page: Math.floor(filters.offset / filters.limit) + 1,
    };
  }

  async updateSchedule(id: string, dto: UpdateReportScheduleDto) {
    const existing = await this.repo.findScheduleById(id);
    if (!existing) throw new NotFoundException(`Report schedule ${id} not found`);

    const data: Prisma.ReportScheduleUncheckedUpdateInput = {
      reportType: dto.reportType,
      frequency: dto.frequency,
      cronExpression: dto.cronExpression,
      recipients: dto.recipients,
      filters: dto.filters,
      isActive: dto.isActive,
    };
    return this.repo.updateSchedule(id, data);
  }

  async deleteSchedule(id: string) {
    const existing = await this.repo.findScheduleById(id);
    if (!existing) throw new NotFoundException(`Report schedule ${id} not found`);
    return this.repo.deleteSchedule(id);
  }
}
