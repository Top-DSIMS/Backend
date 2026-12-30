import { NotFoundException } from '@nestjs/common';
import {
  Prisma,
  ReportRunStatus,
  ReportScheduleFrequency,
  ReportType,
} from '../../../../prisma/generated/client';
import { PrismaService } from '../../../../src/prisma/prisma.service';
import { ReportsRepository } from '../../../../src/modules/reports/reports.repository';
import { ReportsService } from '../../../../src/modules/reports/reports.service';
import { RunReportDto } from '../../../../src/modules/reports/dto/run-report.dto';
import { CreateReportScheduleDto } from '../../../../src/modules/reports/dto/create-report-schedule.dto';
import { UpdateReportScheduleDto } from '../../../../src/modules/reports/dto/update-report-schedule.dto';

jest.mock('../../../../src/utils/reference-id', () => ({
  generateReferenceId: jest.fn().mockResolvedValue('SYN-REP-00001'),
}));

describe('ReportsService', () => {
  const repo = {
    createRun: jest.fn(),
    findRunById: jest.fn(),
    findRuns: jest.fn(),
    createSchedule: jest.fn(),
    findScheduleById: jest.fn(),
    findSchedules: jest.fn(),
    updateSchedule: jest.fn(),
    deleteSchedule: jest.fn(),
  };

  const prismaClient = {
    enrollment: { count: jest.fn(), groupBy: jest.fn(), findMany: jest.fn() },
    traineeProfile: { count: jest.fn(), findUnique: jest.fn() },
    trainerProfile: {
      count: jest.fn(),
      findUnique: jest.fn(),
      findMany: jest.fn(),
    },
    vehicle: { count: jest.fn() },
    invoice: { count: jest.fn(), groupBy: jest.fn(), findMany: jest.fn() },
    trainingClass: { count: jest.fn() },
    trainingSession: {
      count: jest.fn(),
      findMany: jest.fn().mockResolvedValue([]),
    },
    attendanceRecord: { count: jest.fn() },
    fuelRequest: { count: jest.fn() },
    workOrder: { count: jest.fn() },
    accidentReport: { count: jest.fn() },
    lessonProgress: { count: jest.fn() },
    examAttempt: { count: jest.fn() },
    auditLog: { count: jest.fn() },
    transportAuthoritySubmission: { findMany: jest.fn() },
  };

  const buildService = () =>
    new ReportsService(
      { client: prismaClient } as unknown as PrismaService,
      repo as unknown as ReportsRepository,
    );

  beforeEach(() => {
    jest.clearAllMocks();
    prismaClient.trainingSession.findMany.mockResolvedValue([]);
  });

  // ── Dashboards ────────────────────────────────────────────────────────────

  describe('managementDashboard', () => {
    it('returns summary cards and enrollment counts by status', async () => {
      prismaClient.enrollment.count.mockResolvedValue(120);
      prismaClient.enrollment.groupBy.mockResolvedValue([
        { status: 'ENROLLED', _count: { _all: 80 } },
        { status: 'TRAINING_COMPLETED', _count: { _all: 40 } },
      ]);
      prismaClient.traineeProfile.count.mockResolvedValue(100);
      prismaClient.trainerProfile.count.mockResolvedValue(12);
      prismaClient.vehicle.count.mockResolvedValue(8);
      prismaClient.workOrder.count.mockResolvedValue(3);
      prismaClient.accidentReport.count.mockResolvedValue(1);
      prismaClient.invoice.count
        .mockResolvedValueOnce(50) // total
        .mockResolvedValueOnce(30) // PAID
        .mockResolvedValueOnce(20); // OPEN
      prismaClient.attendanceRecord.count.mockResolvedValue(0);
      prismaClient.examAttempt.count.mockResolvedValue(0);
      prismaClient.lessonProgress.count.mockResolvedValue(0);
      prismaClient.trainingClass.count.mockResolvedValue(0);

      const result = await buildService().managementDashboard();

      expect(result).toEqual({
        summaryCards: {
          enrollmentsTotal: 120,
          traineesTotal: 100,
          trainersTotal: 12,
          vehiclesTotal: 8,
          invoicesTotal: 50,
          invoicesPaid: 30,
          invoicesOpen: 20,
        },
        enrollmentsByStatus: [
          { status: 'ENROLLED', count: 80 },
          { status: 'TRAINING_COMPLETED', count: 40 },
        ],
        operations: {
          vehiclesAvailable: 8,
          openWorkOrders: 3,
          openAccidents: 1,
          outstandingBalance: 0,
        },
        academics: {
          examAttempts: 0,
          examPassed: 0,
          examPassRate: 0,
          lessonCompletions: 0,
        },
        attendance: {
          present: 0,
          late: 0,
          absent: 0,
        },
        enrollmentFunnel: {
          waitingForClass: 120,
          classesForming: 0,
          classesInTraining: 0,
        },
        trainerAttendance: {
          verifiedSessions: 0,
        },
        fuel: {
          allocated: 0,
          spent: 0,
        },
        utilization: {
          vehiclesAvailable: 8,
          vehiclesTotal: 8,
          hoursUsed: 0,
          utilizationPct: 0,
        },
      });
      expect(prismaClient.invoice.count).toHaveBeenCalledWith({
        where: { status: 'PAID' },
      });
      expect(prismaClient.invoice.count).toHaveBeenCalledWith({
        where: { status: 'OPEN' },
      });
    });
  });

  describe('registrarDashboard', () => {
    it('counts enrollments, pending documents and classes', async () => {
      prismaClient.enrollment.count
        .mockResolvedValueOnce(15) // total
        .mockResolvedValueOnce(4) // documents PENDING
        .mockResolvedValueOnce(1) // waiting for class
        .mockResolvedValueOnce(6); // in training
      prismaClient.trainingClass.count.mockResolvedValue(3);
      prismaClient.attendanceRecord.count.mockResolvedValue(9);
      prismaClient.invoice.count.mockResolvedValue(2);

      const result = await buildService().registrarDashboard();

      expect(result).toEqual({
        enrollmentsTotal: 15,
        pendingDocuments: 4,
        classesTotal: 3,
        attendanceRecords: 9,
        outstandingInvoices: 2,
        waitingForClass: 1,
        inTraining: 6,
        attendanceLate: 9,
        attendanceAbsent: 9,
      });
      expect(prismaClient.enrollment.count).toHaveBeenCalledWith({
        where: { documentsStatus: 'PENDING' },
      });
    });
  });

  describe('trainerDashboard', () => {
    it('throws when the trainer profile does not exist', async () => {
      prismaClient.trainerProfile.findUnique.mockResolvedValue(null);

      await expect(
        buildService().trainerDashboard('trainer-1'),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(prismaClient.trainingSession.count).not.toHaveBeenCalled();
    });

    it('counts sessions by the trainer userId, not the profile id', async () => {
      prismaClient.trainerProfile.findUnique.mockResolvedValue({
        userId: 'user-1',
      });
      prismaClient.trainingSession.count
        .mockResolvedValueOnce(20)
        .mockResolvedValueOnce(14)
        .mockResolvedValueOnce(3);
      prismaClient.attendanceRecord.count.mockResolvedValue(11);

      const result = await buildService().trainerDashboard('trainer-1');

      expect(result).toEqual({
        trainerProfileId: 'trainer-1',
        sessionsTotal: 20,
        sessionsCompleted: 14,
        attendanceRecords: 11,
        assignedStudents: 0,
        upcomingSessions: 3,
        attendance: { present: 11, late: 11, absent: 11 },
      });
      expect(prismaClient.trainingSession.count).toHaveBeenCalledWith({
        where: { trainerUserId: 'user-1' },
      });
      expect(prismaClient.trainingSession.count).toHaveBeenCalledWith({
        where: { trainerUserId: 'user-1', status: 'COMPLETED' },
      });
    });
  });

  describe('studentDashboard', () => {
    it('counts enrollments for the trainee profile', async () => {
      prismaClient.enrollment.count.mockResolvedValue(2);
      prismaClient.traineeProfile.findUnique.mockResolvedValue({
        userId: 'user-1',
      });
      prismaClient.examAttempt.count.mockResolvedValue(3);
      prismaClient.lessonProgress.count.mockResolvedValue(8);
      prismaClient.attendanceRecord.count.mockResolvedValue(4);

      const result = await buildService().studentDashboard('trainee-1');

      expect(result).toEqual({
        traineeProfileId: 'trainee-1',
        enrollments: 2,
        examAttempts: 3,
        lessonProgress: 8,
        attendanceRecords: 4,
        enrollmentStatus: null,
        enrollmentReferenceId: null,
        latestExam: null,
        attendance: { present: 4, late: 4, absent: 4 },
        outstandingBalance: 0,
      });
      expect(prismaClient.enrollment.count).toHaveBeenCalledWith({
        where: { traineeProfileId: 'trainee-1' },
      });
    });
  });

  // ── Report runs ───────────────────────────────────────────────────────────

  describe('runReport', () => {
    const runDto = (reportType: ReportType, extra?: Partial<RunReportDto>) =>
      ({ reportType, ...extra }) as RunReportDto;

    beforeEach(() => {
      repo.createRun.mockImplementation((data) =>
        Promise.resolve({ id: 'run-1', ...data }),
      );
    });

    it('stores reference, requester and parameters', async () => {
      prismaClient.auditLog.count.mockResolvedValue(5);

      await buildService().runReport(
        ReportType.AUDIT_LOG,
        runDto(ReportType.AUDIT_LOG, {
          scope: 'BRANCH',
          dateFrom: '2026-01-01T00:00:00.000Z',
          dateTo: '2026-01-31T00:00:00.000Z',
          format: 'CSV',
        }),
        'user-1',
      );

      expect(repo.createRun).toHaveBeenCalledWith(
        expect.objectContaining({
          referenceId: 'SYN-REP-00001',
          reportType: ReportType.AUDIT_LOG,
          requestedById: 'user-1',
          scope: 'BRANCH',
          parameters: {
            scope: 'BRANCH',
            dateFrom: '2026-01-01T00:00:00.000Z',
            dateTo: '2026-01-31T00:00:00.000Z',
            format: 'CSV',
          },
          status: ReportRunStatus.COMPLETED,
          resultSummary: { auditLogs: 5 },
          format: 'CSV',
        }),
      );
    });

    it('defaults requester to null and format to JSON', async () => {
      prismaClient.trainerProfile.findMany.mockResolvedValue([]);

      await buildService().runReport(
        ReportType.TRAINER_PERFORMANCE,
        runDto(ReportType.TRAINER_PERFORMANCE),
      );

      expect(repo.createRun).toHaveBeenCalledWith(
        expect.objectContaining({
          requestedById: null,
          scope: null,
          format: 'JSON',
          resultSummary: { trainers: [] },
        }),
      );
      expect(repo.createRun.mock.calls[0][0].completedAt).toBeInstanceOf(Date);
    });

    it('applies the date range to the aggregate query', async () => {
      prismaClient.attendanceRecord.count.mockResolvedValue(3);

      await buildService().runReport(
        ReportType.ATTENDANCE_SUMMARY,
        runDto(ReportType.ATTENDANCE_SUMMARY, {
          dateFrom: '2026-02-01T00:00:00.000Z',
          dateTo: '2026-02-28T00:00:00.000Z',
        }),
      );

      expect(prismaClient.attendanceRecord.count).toHaveBeenCalledWith({
        where: {
          createdAt: {
            gte: new Date('2026-02-01T00:00:00.000Z'),
            lte: new Date('2026-02-28T00:00:00.000Z'),
          },
        },
      });
    });

    type ReportCase = [ReportType, () => void, Record<string, unknown>];
    const reportCases: ReportCase[] = [
      [
        ReportType.ENROLLMENT_SUMMARY,
        () => {
          prismaClient.enrollment.groupBy.mockResolvedValue([
            { status: 'ENROLLED', _count: { _all: 7 } },
          ]);
        },
        { byStatus: [{ status: 'ENROLLED', count: 7 }] },
      ],
      [
        ReportType.FINANCIAL_SUMMARY,
        () => {
          prismaClient.invoice.groupBy.mockResolvedValue([
            { status: 'PAID', _count: { _all: 2 }, _sum: { total: 1000 } },
          ]);
        },
        {
          invoices: [{ status: 'PAID', count: 2, total: 1000 }],
          transactions: [],
          refunds: 0,
        },
      ],
      [
        ReportType.PAYMENT_OVERDUE,
        () => {
          prismaClient.invoice.findMany.mockResolvedValue([
            { id: 'inv-1', status: 'OPEN' },
          ]);
        },
        { invoices: [{ id: 'inv-1', status: 'OPEN' }] },
      ],
      [
        ReportType.ATTENDANCE_SUMMARY,
        () => {
          prismaClient.attendanceRecord.count.mockResolvedValue(11);
        },
        { attendanceRecords: 11, byStatus: [] },
      ],
      [
        ReportType.TRAINING_UTILIZATION,
        () => {
          prismaClient.trainingSession.count.mockResolvedValue(6);
          prismaClient.trainingSession.findMany.mockResolvedValue([]);
          prismaClient.vehicle.count.mockResolvedValue(4);
          prismaClient.workOrder.count.mockResolvedValue(0);
        },
        {
          sessions: 6,
          completed: 6,
          vehicles: 4,
          available: 4,
          hoursUsed: 0,
          maintenance: 0,
          utilizationPct: 0,
        },
      ],
      [
        ReportType.FUEL_EXPENDITURE,
        () => {
          prismaClient.fuelRequest.count.mockResolvedValue(4);
        },
        { fuelRequests: 4, allocations: [] },
      ],
      [
        ReportType.MAINTENANCE_COMPLIANCE,
        () => {
          prismaClient.workOrder.count.mockResolvedValue(3);
        },
        { workOrders: 3, overdueVehicles: [] },
      ],
      [
        ReportType.SAFETY_ACCIDENTS,
        () => {
          prismaClient.accidentReport.count.mockResolvedValue(1);
        },
        { accidents: 1, byStatus: [] },
      ],
      [
        ReportType.STUDENT_PROGRESS,
        () => {
          prismaClient.lessonProgress.count.mockResolvedValue(25);
        },
        { lessonProgressRecords: 25, examResults: [] },
      ],
      [
        ReportType.TRAINER_PERFORMANCE,
        () => {
          prismaClient.trainerProfile.findMany.mockResolvedValue([]);
        },
        { trainers: [] },
      ],
      [
        ReportType.AUDIT_LOG,
        () => {
          prismaClient.auditLog.count.mockResolvedValue(40);
        },
        { auditLogs: 40 },
      ],
      [ReportType.TRANSPORT_AUTHORITY_SUBMISSION, () => undefined, {}],
    ];

    it.each(reportCases)(
      'builds the %s report',
      async (type, arrange, expected) => {
        arrange();

        await buildService().runReport(type, runDto(type));

        expect(repo.createRun).toHaveBeenCalledWith(
          expect.objectContaining({ resultSummary: expected }),
        );
      },
    );

    it('marks overdue invoices with an OPEN status filter', async () => {
      prismaClient.invoice.findMany.mockResolvedValue([]);

      await buildService().runReport(
        ReportType.PAYMENT_OVERDUE,
        runDto(ReportType.PAYMENT_OVERDUE),
      );

      expect(prismaClient.invoice.findMany).toHaveBeenCalledWith({
        where: {
          status: { in: ['OPEN', 'PARTIALLY_PAID'] },
          createdAt: undefined,
        },
        take: 100,
        orderBy: { createdAt: 'desc' },
      });
    });
  });

  describe('findRunById', () => {
    it('throws when the run does not exist', async () => {
      repo.findRunById.mockResolvedValue(null);
      await expect(
        buildService().findRunById('missing'),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('returns the run when found', async () => {
      repo.findRunById.mockResolvedValue({ id: 'run-1' });
      await expect(buildService().findRunById('run-1')).resolves.toEqual({
        id: 'run-1',
      });
    });
  });

  describe('findRuns', () => {
    it('computes the page from limit and offset', async () => {
      repo.findRuns.mockResolvedValue({ data: [], total: 0 });

      const result = await buildService().findRuns({ limit: 20, offset: 40 });

      expect(result).toEqual({
        data: [],
        total: 0,
        limit: 20,
        offset: 40,
        page: 3,
      });
    });
  });

  // ── Schedules ─────────────────────────────────────────────────────────────

  describe('createSchedule', () => {
    it('applies defaults when optional fields are missing', async () => {
      repo.createSchedule.mockResolvedValue({ id: 'sch-1' });

      await buildService().createSchedule(
        { reportType: ReportType.FINANCIAL_SUMMARY } as CreateReportScheduleDto,
        'user-1',
      );

      expect(repo.createSchedule).toHaveBeenCalledWith({
        referenceId: 'SYN-REP-00001',
        reportType: ReportType.FINANCIAL_SUMMARY,
        frequency: ReportScheduleFrequency.WEEKLY,
        cronExpression: null,
        recipients: [],
        filters: Prisma.JsonNull,
        isActive: true,
        createdById: 'user-1',
      });
    });

    it('passes provided fields through', async () => {
      repo.createSchedule.mockResolvedValue({ id: 'sch-1' });
      const dto = {
        reportType: ReportType.AUDIT_LOG,
        frequency: ReportScheduleFrequency.DAILY,
        cronExpression: '0 6 * * *',
        recipients: ['ops@example.com'],
        filters: { branchId: 'br-1' },
        isActive: false,
      } as CreateReportScheduleDto;

      await buildService().createSchedule(dto, 'user-2');

      expect(repo.createSchedule).toHaveBeenCalledWith(
        expect.objectContaining({
          frequency: ReportScheduleFrequency.DAILY,
          cronExpression: '0 6 * * *',
          recipients: ['ops@example.com'],
          filters: { branchId: 'br-1' },
          isActive: false,
          createdById: 'user-2',
        }),
      );
    });
  });

  describe('updateSchedule', () => {
    it('throws when the schedule does not exist', async () => {
      repo.findScheduleById.mockResolvedValue(null);

      await expect(
        buildService().updateSchedule('missing', {} as UpdateReportScheduleDto),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(repo.updateSchedule).not.toHaveBeenCalled();
    });

    it('updates only the provided fields', async () => {
      repo.findScheduleById.mockResolvedValue({ id: 'sch-1' });
      repo.updateSchedule.mockResolvedValue({ id: 'sch-1', isActive: false });

      await buildService().updateSchedule('sch-1', {
        isActive: false,
      } as UpdateReportScheduleDto);

      expect(repo.updateSchedule).toHaveBeenCalledWith('sch-1', {
        reportType: undefined,
        frequency: undefined,
        cronExpression: undefined,
        recipients: undefined,
        filters: undefined,
        isActive: false,
      });
    });
  });

  describe('deleteSchedule', () => {
    it('throws when the schedule does not exist', async () => {
      repo.findScheduleById.mockResolvedValue(null);

      await expect(
        buildService().deleteSchedule('missing'),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(repo.deleteSchedule).not.toHaveBeenCalled();
    });

    it('deletes an existing schedule', async () => {
      repo.findScheduleById.mockResolvedValue({ id: 'sch-1' });
      repo.deleteSchedule.mockResolvedValue({ id: 'sch-1' });

      await buildService().deleteSchedule('sch-1');

      expect(repo.deleteSchedule).toHaveBeenCalledWith('sch-1');
    });
  });
});
