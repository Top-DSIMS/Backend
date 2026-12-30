import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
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
import {
  toCsv,
  toExcelXml,
  toPdf,
  type ExportFormat,
} from './report-export.util';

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

    const [vehiclesAvailable, openWorkOrders, openAccidents, outstanding] =
      await Promise.all([
        this.prisma.client.vehicle.count({
          where: {
            deletedAt: null,
            status: 'ACTIVE',
            statusSubstate: 'AVAILABLE',
          },
        }),
        this.prisma.client.workOrder.count({
          where: { status: { in: ['OPENED', 'IN_PROGRESS'] } },
        }),
        this.prisma.client.accidentReport.count({
          where: { status: { in: ['SUBMITTED', 'UNDER_REVIEW'] } },
        }),
        this.prisma.client.invoice.aggregate
          ? this.prisma.client.invoice.aggregate({
              where: { status: { in: ['OPEN', 'PARTIALLY_PAID'] } },
              _sum: { amountDue: true },
            })
          : Promise.resolve({ _sum: { amountDue: 0 } }),
      ]);

    const [
      attendancePresent,
      attendanceLate,
      attendanceAbsent,
      examAttempts,
      examPassed,
      lessonCompletions,
      waitingForClass,
      fuelAllocations,
      classesForming,
      classesInTraining,
      trainerAttendance,
      completedSessions,
    ] = await Promise.all([
      this.prisma.client.attendanceRecord?.count
        ? this.prisma.client.attendanceRecord.count({
            where: { status: 'PRESENT' },
          })
        : Promise.resolve(0),
      this.prisma.client.attendanceRecord?.count
        ? this.prisma.client.attendanceRecord.count({
            where: { status: 'LATE' },
          })
        : Promise.resolve(0),
      this.prisma.client.attendanceRecord?.count
        ? this.prisma.client.attendanceRecord.count({
            where: { status: 'ABSENT' },
          })
        : Promise.resolve(0),
      this.prisma.client.examAttempt?.count
        ? this.prisma.client.examAttempt.count({ where: { status: 'SCORED' } })
        : Promise.resolve(0),
      this.prisma.client.examAttempt?.count
        ? this.prisma.client.examAttempt.count({
            where: { status: 'SCORED', passed: true },
          })
        : Promise.resolve(0),
      this.prisma.client.lessonProgress.count({
        where: { completedAt: { not: null } },
      }),
      this.prisma.client.enrollment.count({
        where: { status: 'WAITING_FOR_CLASS' },
      }),
      this.prisma.client.fuelWeeklyAllocation?.aggregate
        ? this.prisma.client.fuelWeeklyAllocation.aggregate({
            _sum: { allocatedAmount: true, spentAmount: true },
          })
        : Promise.resolve({
            _sum: { allocatedAmount: 0, spentAmount: 0 },
          }),
      this.prisma.client.trainingClass?.count
        ? this.prisma.client.trainingClass.count({
            where: { status: 'FORMING' },
          })
        : this.prisma.client.enrollment.count({
            where: { status: 'WAITING_FOR_CLASS' },
          }),
      this.prisma.client.trainingClass?.count
        ? this.prisma.client.trainingClass.count({
            where: { status: 'STARTED' },
          })
        : this.prisma.client.enrollment.count({
            where: { status: 'IN_TRAINING' },
          }),
      this.prisma.client.attendanceRecord?.count
        ? this.prisma.client.attendanceRecord.count({
            where: { trainerCheckInLat: { not: null } },
          })
        : Promise.resolve(0),
      this.prisma.client.trainingSession?.findMany
        ? this.prisma.client.trainingSession.findMany({
            where: { status: 'COMPLETED' },
            select: { startAt: true, endAt: true },
          })
        : Promise.resolve([]),
    ]);

    const hoursUsed = completedSessions.reduce(
      (sum, session) =>
        sum + (session.endAt.getTime() - session.startAt.getTime()) / 3_600_000,
      0,
    );
    const capacityHours = Math.max(vehiclesTotal, 1) * 40;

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
      operations: {
        vehiclesAvailable,
        openWorkOrders,
        openAccidents,
        outstandingBalance: outstanding._sum.amountDue ?? 0,
      },
      academics: {
        examAttempts,
        examPassed,
        examPassRate:
          examAttempts > 0
            ? Number(((examPassed / examAttempts) * 100).toFixed(2))
            : 0,
        lessonCompletions,
      },
      attendance: {
        present: attendancePresent,
        late: attendanceLate,
        absent: attendanceAbsent,
      },
      enrollmentFunnel: {
        waitingForClass,
        classesForming,
        classesInTraining,
      },
      trainerAttendance: {
        verifiedSessions: trainerAttendance,
      },
      fuel: {
        allocated: fuelAllocations._sum.allocatedAmount ?? 0,
        spent: fuelAllocations._sum.spentAmount ?? 0,
      },
      utilization: {
        vehiclesAvailable,
        vehiclesTotal,
        hoursUsed: Number(hoursUsed.toFixed(2)),
        utilizationPct:
          vehiclesTotal > 0
            ? Number(
                Math.min(100, (hoursUsed / capacityHours) * 100).toFixed(2),
              )
            : 0,
      },
    };
  }

  async registrarDashboard() {
    const [
      enrollmentsTotal,
      pendingDocuments,
      classesTotal,
      attendanceRecords,
      outstandingInvoices,
    ] = await Promise.all([
      this.prisma.client.enrollment.count(),
      this.prisma.client.enrollment.count({
        where: { documentsStatus: 'PENDING' },
      }),
      this.prisma.client.trainingClass.count(),
      this.prisma.client.attendanceRecord?.count
        ? this.prisma.client.attendanceRecord.count()
        : Promise.resolve(0),
      this.prisma.client.invoice.count({
        where: { status: { in: ['OPEN', 'PARTIALLY_PAID'] } },
      }),
    ]);
    const [waitingForClass, attendanceLate, attendanceAbsent, inTraining] =
      await Promise.all([
        this.prisma.client.enrollment.count({
          where: { status: 'WAITING_FOR_CLASS' },
        }),
        this.prisma.client.attendanceRecord?.count
          ? this.prisma.client.attendanceRecord.count({
              where: { status: 'LATE' },
            })
          : Promise.resolve(0),
        this.prisma.client.attendanceRecord?.count
          ? this.prisma.client.attendanceRecord.count({
              where: { status: 'ABSENT' },
            })
          : Promise.resolve(0),
        this.prisma.client.enrollment.count({
          where: { status: 'IN_TRAINING' },
        }),
      ]);
    return {
      enrollmentsTotal,
      pendingDocuments,
      classesTotal,
      attendanceRecords,
      outstandingInvoices,
      waitingForClass,
      inTraining,
      attendanceLate,
      attendanceAbsent,
    };
  }

  async trainerDashboard(
    trainerProfileId: string,
    actorUserId?: string,
    canViewAll = true,
  ) {
    const profile = await this.prisma.client.trainerProfile.findUnique({
      where: { id: trainerProfileId },
      select: { userId: true },
    });
    if (!profile) {
      throw new NotFoundException(
        `Trainer profile ${trainerProfileId} not found`,
      );
    }
    if (!canViewAll && actorUserId && profile.userId !== actorUserId) {
      throw new ForbiddenException(
        'Not allowed to view this trainer dashboard',
      );
    }

    const [
      sessionsTotal,
      sessionsCompleted,
      attendanceRecords,
      assignedStudents,
      upcomingSessions,
      attendancePresent,
      attendanceLate,
      attendanceAbsent,
    ] = await Promise.all([
      this.prisma.client.trainingSession.count({
        where: { trainerUserId: profile.userId },
      }),
      this.prisma.client.trainingSession.count({
        where: { trainerUserId: profile.userId, status: 'COMPLETED' },
      }),
      this.prisma.client.attendanceRecord?.count
        ? this.prisma.client.attendanceRecord.count({
            where: { trainerUserId: profile.userId },
          })
        : Promise.resolve(0),
      this.prisma.client.trainingSession.findMany
        ? this.prisma.client.trainingSession
            .findMany({
              where: { trainerUserId: profile.userId },
              distinct: ['traineeUserId'],
              select: { traineeUserId: true },
            })
            .then((rows) => rows.length)
        : Promise.resolve(0),
      this.prisma.client.trainingSession.count({
        where: {
          trainerUserId: profile.userId,
          status: 'SCHEDULED',
          startAt: { gte: new Date() },
        },
      }),
      this.prisma.client.attendanceRecord?.count
        ? this.prisma.client.attendanceRecord.count({
            where: { trainerUserId: profile.userId, status: 'PRESENT' },
          })
        : Promise.resolve(0),
      this.prisma.client.attendanceRecord?.count
        ? this.prisma.client.attendanceRecord.count({
            where: { trainerUserId: profile.userId, status: 'LATE' },
          })
        : Promise.resolve(0),
      this.prisma.client.attendanceRecord?.count
        ? this.prisma.client.attendanceRecord.count({
            where: { trainerUserId: profile.userId, status: 'ABSENT' },
          })
        : Promise.resolve(0),
    ]);
    return {
      trainerProfileId,
      sessionsTotal,
      sessionsCompleted,
      attendanceRecords,
      assignedStudents,
      upcomingSessions,
      attendance: {
        present: attendancePresent,
        late: attendanceLate,
        absent: attendanceAbsent,
      },
    };
  }

  async studentDashboard(
    traineeProfileId: string,
    actorUserId?: string,
    canViewAll = true,
  ) {
    const profile = await this.prisma.client.traineeProfile.findUnique({
      where: { id: traineeProfileId },
      select: { userId: true },
    });
    if (
      !canViewAll &&
      actorUserId &&
      profile &&
      profile.userId !== actorUserId
    ) {
      throw new ForbiddenException(
        'Not allowed to view this student dashboard',
      );
    }
    const [
      enrollments,
      examAttempts,
      lessonProgress,
      attendanceRecords,
      latestEnrollment,
      latestExam,
      attendancePresent,
      attendanceLate,
      attendanceAbsent,
      outstanding,
    ] = await Promise.all([
      this.prisma.client.enrollment.count({
        where: { traineeProfileId },
      }),
      this.prisma.client.examAttempt?.count
        ? this.prisma.client.examAttempt.count({
            where: { traineeProfileId },
          })
        : Promise.resolve(0),
      this.prisma.client.lessonProgress.count({
        where: { traineeProfileId },
      }),
      profile && this.prisma.client.attendanceRecord?.count
        ? this.prisma.client.attendanceRecord.count({
            where: { traineeUserId: profile.userId },
          })
        : Promise.resolve(0),
      this.prisma.client.enrollment.findFirst
        ? this.prisma.client.enrollment.findFirst({
            where: { traineeProfileId, deletedAt: null },
            orderBy: { createdAt: 'desc' },
            select: { status: true, referenceId: true },
          })
        : Promise.resolve(null),
      this.prisma.client.examAttempt?.findFirst
        ? this.prisma.client.examAttempt.findFirst({
            where: { traineeProfileId, status: 'SCORED' },
            orderBy: { scoredAt: 'desc' },
            select: { score: true, passed: true, scoredAt: true },
          })
        : Promise.resolve(null),
      profile && this.prisma.client.attendanceRecord?.count
        ? this.prisma.client.attendanceRecord.count({
            where: { traineeUserId: profile.userId, status: 'PRESENT' },
          })
        : Promise.resolve(0),
      profile && this.prisma.client.attendanceRecord?.count
        ? this.prisma.client.attendanceRecord.count({
            where: { traineeUserId: profile.userId, status: 'LATE' },
          })
        : Promise.resolve(0),
      profile && this.prisma.client.attendanceRecord?.count
        ? this.prisma.client.attendanceRecord.count({
            where: { traineeUserId: profile.userId, status: 'ABSENT' },
          })
        : Promise.resolve(0),
      profile && this.prisma.client.invoice.aggregate
        ? this.prisma.client.invoice.aggregate({
            where: {
              userId: profile.userId,
              status: { in: ['OPEN', 'PARTIALLY_PAID'] },
            },
            _sum: { amountDue: true },
          })
        : Promise.resolve({ _sum: { amountDue: 0 } }),
    ]);
    return {
      traineeProfileId,
      enrollments,
      examAttempts,
      lessonProgress,
      attendanceRecords,
      enrollmentStatus: latestEnrollment?.status ?? null,
      enrollmentReferenceId: latestEnrollment?.referenceId ?? null,
      latestExam: latestExam
        ? {
            score: latestExam.score,
            passed: latestExam.passed,
            scoredAt: latestExam.scoredAt,
          }
        : null,
      attendance: {
        present: attendancePresent,
        late: attendanceLate,
        absent: attendanceAbsent,
      },
      outstandingBalance: outstanding._sum.amountDue ?? 0,
    };
  }

  async myDashboard(userId: string) {
    const trainer = await this.prisma.client.trainerProfile.findFirst({
      where: { userId, deletedAt: null },
      select: { id: true },
    });
    if (trainer) {
      return {
        role: 'TRAINER',
        ...(await this.trainerDashboard(trainer.id, userId, false)),
      };
    }
    const trainee = await this.prisma.client.traineeProfile.findFirst({
      where: { userId, deletedAt: null },
      select: { id: true },
    });
    if (trainee) {
      return {
        role: 'TRAINEE',
        ...(await this.studentDashboard(trainee.id, userId, false)),
      };
    }
    return { role: 'STAFF', ...(await this.registrarDashboard()) };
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
    const createdAtFilter =
      dateRange.gte || dateRange.lte ? dateRange : undefined;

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
        const transactions = this.prisma.client.financialTransaction?.groupBy
          ? await this.prisma.client.financialTransaction.groupBy({
              by: ['paymentMethod', 'status'],
              _count: { _all: true },
              _sum: { amount: true },
            })
          : [];
        const refunds = this.prisma.client.refundRecord?.count
          ? await this.prisma.client.refundRecord.count()
          : 0;
        return {
          invoices: invoices.map((r) => ({
            status: r.status,
            count: r._count._all,
            total: r._sum.total,
          })),
          transactions: transactions.map((r) => ({
            paymentMethod: r.paymentMethod,
            status: r.status,
            count: r._count._all,
            total: r._sum.amount,
          })),
          refunds,
        };
      }
      case 'PAYMENT_OVERDUE': {
        const open = await this.prisma.client.invoice.findMany({
          where: {
            status: { in: ['OPEN', 'PARTIALLY_PAID'] },
            createdAt: createdAtFilter,
          },
          take: 100,
          orderBy: { createdAt: 'desc' },
        });
        return { invoices: open };
      }
      case 'ATTENDANCE_SUMMARY': {
        const byStatus = this.prisma.client.attendanceRecord.groupBy
          ? await this.prisma.client.attendanceRecord.groupBy({
              by: ['status'],
              _count: { _all: true },
              where: { createdAt: createdAtFilter },
            })
          : [];
        const count = await this.prisma.client.attendanceRecord.count({
          where: { createdAt: createdAtFilter },
        });
        return {
          attendanceRecords: count,
          byStatus: byStatus.map((r) => ({
            status: r.status,
            count: r._count._all,
          })),
        };
      }
      case 'TRAINING_UTILIZATION': {
        const sessions = await this.prisma.client.trainingSession.count({
          where: { createdAt: createdAtFilter },
        });
        const completed = await this.prisma.client.trainingSession.count({
          where: { createdAt: createdAtFilter, status: 'COMPLETED' },
        });
        const vehicles = await this.prisma.client.vehicle.count({
          where: { deletedAt: null },
        });
        const available = await this.prisma.client.vehicle.count({
          where: {
            deletedAt: null,
            status: 'ACTIVE',
            statusSubstate: 'AVAILABLE',
          },
        });
        const completedSessions =
          await this.prisma.client.trainingSession.findMany({
            where: { createdAt: createdAtFilter, status: 'COMPLETED' },
            select: { startAt: true, endAt: true, vehicleId: true },
          });
        const hoursUsed = completedSessions.reduce(
          (sum, session) =>
            sum +
            (session.endAt.getTime() - session.startAt.getTime()) / 3_600_000,
          0,
        );
        const maintenance = await this.prisma.client.workOrder.count({
          where: { openedAt: createdAtFilter },
        });
        return {
          sessions,
          completed,
          vehicles,
          available,
          hoursUsed: Number(hoursUsed.toFixed(2)),
          maintenance,
          utilizationPct:
            vehicles > 0
              ? Number((((vehicles - available) / vehicles) * 100).toFixed(2))
              : 0,
        };
      }
      case 'FUEL_EXPENDITURE': {
        const requests = await this.prisma.client.fuelRequest.count({
          where: { createdAt: createdAtFilter },
        });
        const allocations = this.prisma.client.fuelWeeklyAllocation
          ? await this.prisma.client.fuelWeeklyAllocation.findMany({
              where: createdAtFilter
                ? { createdAt: createdAtFilter }
                : undefined,
              include: { expenses: true },
            })
          : [];
        return { fuelRequests: requests, allocations };
      }
      case 'MAINTENANCE_COMPLIANCE': {
        const workOrders = await this.prisma.client.workOrder.count({
          where: { createdAt: createdAtFilter },
        });
        const due = this.prisma.client.vehicle.findMany
          ? await this.prisma.client.vehicle.findMany({
              where: {
                deletedAt: null,
                nextServiceDueDate: { lte: new Date() },
              },
              select: { id: true, plateNo: true, nextServiceDueDate: true },
            })
          : [];
        return { workOrders, overdueVehicles: due };
      }
      case 'SAFETY_ACCIDENTS': {
        const accidents = await this.prisma.client.accidentReport.count({
          where: { createdAt: createdAtFilter },
        });
        const byStatus = this.prisma.client.accidentReport.groupBy
          ? await this.prisma.client.accidentReport.groupBy({
              by: ['status'],
              _count: { _all: true },
            })
          : [];
        return {
          accidents,
          byStatus: byStatus.map((r) => ({
            status: r.status,
            count: r._count._all,
          })),
        };
      }
      case 'STUDENT_PROGRESS': {
        const progress = await this.prisma.client.lessonProgress.count({
          where: { createdAt: createdAtFilter },
        });
        const attempts = this.prisma.client.examAttempt?.groupBy
          ? await this.prisma.client.examAttempt.groupBy({
              by: ['passed'],
              _count: { _all: true },
              where: { status: 'SCORED' },
            })
          : [];
        return { lessonProgressRecords: progress, examResults: attempts };
      }
      case 'TRAINER_PERFORMANCE': {
        const trainers = await this.prisma.client.trainerProfile.findMany({
          select: {
            id: true,
            userId: true,
            user: { select: { firstName: true, lastName: true } },
          },
        });
        const rows = [];
        for (const trainer of trainers) {
          const [sessions, completed, late, absences] = await Promise.all([
            this.prisma.client.trainingSession.count({
              where: { trainerUserId: trainer.userId },
            }),
            this.prisma.client.trainingSession.count({
              where: { trainerUserId: trainer.userId, status: 'COMPLETED' },
            }),
            this.prisma.client.attendanceRecord.count({
              where: { trainerUserId: trainer.userId, status: 'LATE' },
            }),
            this.prisma.client.attendanceRecord.count({
              where: { trainerUserId: trainer.userId, status: 'ABSENT' },
            }),
          ]);
          rows.push({
            trainerProfileId: trainer.id,
            trainerName:
              `${trainer.user.firstName} ${trainer.user.lastName}`.trim(),
            sessions,
            completed,
            late,
            absences,
          });
        }
        return { trainers: rows };
      }
      case 'AUDIT_LOG': {
        const logs = await this.prisma.client.auditLog.count({
          where: { createdAt: createdAtFilter },
        });
        return { auditLogs: logs };
      }
      case 'TRANSPORT_AUTHORITY_SUBMISSION': {
        const submissions =
          await this.prisma.client.transportAuthoritySubmission.findMany({
            where: createdAtFilter ? { createdAt: createdAtFilter } : undefined,
            include: { students: true },
            take: 200,
            orderBy: { createdAt: 'desc' },
          });
        return { submissions };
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
    if (!existing)
      throw new NotFoundException(`Report schedule ${id} not found`);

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
    if (!existing)
      throw new NotFoundException(`Report schedule ${id} not found`);
    return this.repo.deleteSchedule(id);
  }

  async exportRun(id: string, format: ExportFormat) {
    const run = await this.findRunById(id);
    return this.exportPayload(
      `Report ${run.referenceId}`,
      run.resultSummary,
      format,
    );
  }

  async exportStudents(format: ExportFormat) {
    const enrollments = await this.prisma.client.enrollment.findMany({
      where: { deletedAt: null },
      include: {
        traineeProfile: { include: { user: true } },
        branch: true,
      },
      take: 2000,
      orderBy: { createdAt: 'desc' },
    });
    const rows = enrollments.map((e) => ({
      registrationId: e.referenceId,
      studentName:
        `${e.traineeProfile.user.firstName} ${e.traineeProfile.user.lastName}`.trim(),
      email: e.traineeProfile.user.email,
      phoneNumber: e.traineeProfile.user.phoneNumber,
      licenseCategory: e.licenseCategory,
      licenseClass: e.licenseClass,
      status: e.status,
      branch: e.branch?.name ?? '',
    }));
    return this.exportPayload('Registered students', rows, format);
  }

  async exportQualifiedStudents(format: ExportFormat) {
    const enrollments = await this.prisma.client.enrollment.findMany({
      where: {
        deletedAt: null,
        status: 'ELIGIBLE_FOR_NATIONAL_EXAM',
      },
      include: {
        traineeProfile: { include: { user: true } },
        branch: true,
      },
      take: 2000,
      orderBy: { createdAt: 'desc' },
    });
    const rows = enrollments.map((e) => ({
      registrationId: e.referenceId,
      studentName:
        `${e.traineeProfile.user.firstName} ${e.traineeProfile.user.lastName}`.trim(),
      email: e.traineeProfile.user.email,
      phoneNumber: e.traineeProfile.user.phoneNumber,
      nationalId: e.traineeProfile.nationalId,
      licenseCategory: e.licenseCategory,
      licenseClass: e.licenseClass,
      status: e.status,
      nationalExamResult: e.nationalExamResult,
      branch: e.branch?.name ?? '',
    }));
    return this.exportPayload('Qualified students', rows, format);
  }

  private async exportPayload(
    title: string,
    payload: unknown,
    format: ExportFormat,
  ) {
    const normalized = (format ?? 'JSON').toUpperCase() as ExportFormat;
    if (normalized === 'CSV') {
      return {
        fileName: `${title.replace(/\s+/g, '-').toLowerCase()}.csv`,
        contentType: 'text/csv',
        body: Buffer.from(toCsv(payload), 'utf8'),
      };
    }
    if (normalized === 'EXCEL') {
      return {
        fileName: `${title.replace(/\s+/g, '-').toLowerCase()}.xls`,
        contentType: 'application/vnd.ms-excel',
        body: Buffer.from(toExcelXml(payload), 'utf8'),
      };
    }
    if (normalized === 'PDF') {
      return {
        fileName: `${title.replace(/\s+/g, '-').toLowerCase()}.pdf`,
        contentType: 'application/pdf',
        body: await toPdf(title, payload),
      };
    }
    return {
      fileName: `${title.replace(/\s+/g, '-').toLowerCase()}.json`,
      contentType: 'application/json',
      body: Buffer.from(JSON.stringify(payload, null, 2), 'utf8'),
    };
  }
}
