import {
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import {
  PracticalAttendanceStatus,
  VehicleSubstatus,
} from '../../../prisma/generated/client';
import { PrismaService } from '../../prisma/prisma.service';
import { SchoolFinanceService } from '../financial/school-finance/school-finance.service';
import { FuelService } from '../fuel/fuel.service';
import { ReportsService } from '../reports/reports.service';
import { OpsNotifyService } from './ops-notify.service';
import {
  DOCUMENT_EXPIRY_REMINDER_DAYS,
  MAINTENANCE_REMINDER_DAYS,
  OPS_REMINDER_INTERVAL_MS,
} from './ops.constants';

@Injectable()
export class OpsReminderService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(OpsReminderService.name);
  private timer?: NodeJS.Timeout;
  private bootTimer?: NodeJS.Timeout;

  constructor(
    private readonly prisma: PrismaService,
    private readonly notify: OpsNotifyService,
    private readonly finance: SchoolFinanceService,
    private readonly fuel: FuelService,
    private readonly reports: ReportsService,
  ) {}

  onModuleInit() {
    this.bootTimer = setTimeout(() => {
      void this.runReminders();
    }, 15_000);
    this.timer = setInterval(() => {
      void this.runReminders();
    }, OPS_REMINDER_INTERVAL_MS);
  }

  onModuleDestroy() {
    if (this.timer) clearInterval(this.timer);
    if (this.bootTimer) clearTimeout(this.bootTimer);
  }

  async runReminders() {
    try {
      await Promise.all([
        this.remindExpiringDocuments(),
        this.remindMaintenance(),
        this.lockOverdueVehicles(),
        this.finance.sendPaymentReminders(),
        this.generateWeeklyFuel(),
        this.markNoShowAbsences(),
        this.runDueReportSchedules(),
        this.remindTrainerDocuments(),
        this.remindClassStartDates(),
        this.expireWaitlistOffers(),
      ]);
    } catch (error) {
      this.logger.warn(`Reminder job failed: ${String(error)}`);
    }
  }

  private async remindExpiringDocuments() {
    const until = new Date();
    until.setDate(until.getDate() + DOCUMENT_EXPIRY_REMINDER_DAYS);
    const vehicles = await this.prisma.client.vehicle.findMany({
      where: {
        deletedAt: null,
        OR: [
          { insuranceExpiry: { lte: until } },
          { registrationExpiry: { lte: until } },
        ],
      },
    });
    if (!vehicles.length) return;
    const recipients = await this.notify.registrarAndManagementIds();
    for (const vehicle of vehicles) {
      for (const recipientId of recipients) {
        const already = await this.notify.alreadyNotifiedToday(
          recipientId,
          'Vehicle document expiry reminder',
          vehicle.id,
        );
        if (already) continue;
        await this.notify.notifyUser(
          recipientId,
          'Vehicle document expiry reminder',
          `Vehicle ${vehicle.plateNo} has insurance or registration expiring soon.`,
          'VEHICLE',
          vehicle.id,
        );
      }
      const now = new Date();
      if (
        (vehicle.insuranceExpiry && vehicle.insuranceExpiry <= now) ||
        (vehicle.registrationExpiry && vehicle.registrationExpiry <= now)
      ) {
        await this.prisma.client.vehicle.update({
          where: { id: vehicle.id },
          data: { statusSubstate: VehicleSubstatus.DOCS_EXPIRED },
        });
        await this.notify.notifyVehicleUnavailable(
          vehicle.id,
          vehicle.plateNo,
          'DOCS_EXPIRED',
        );
      }
    }
  }

  private async remindMaintenance() {
    const until = new Date();
    until.setDate(until.getDate() + MAINTENANCE_REMINDER_DAYS);
    const monthAgo = new Date();
    monthAgo.setDate(monthAgo.getDate() - 30);
    const vehicles = await this.prisma.client.vehicle.findMany({
      where: {
        deletedAt: null,
        OR: [
          { nextServiceDueDate: { lte: until } },
          { nextServiceDueDate: null, lastServiceDate: { lte: monthAgo } },
          {
            nextServiceDueDate: null,
            lastServiceDate: null,
            createdAt: { lte: monthAgo },
          },
        ],
      },
    });
    if (!vehicles.length) return;
    const recipients = await this.notify.registrarAndManagementIds();
    for (const vehicle of vehicles) {
      for (const recipientId of recipients) {
        const already = await this.notify.alreadyNotifiedToday(
          recipientId,
          'Monthly maintenance reminder',
          vehicle.id,
        );
        if (already) continue;
        await this.notify.notifyUser(
          recipientId,
          'Monthly maintenance reminder',
          `Vehicle ${vehicle.plateNo} is due for maintenance.`,
          'MAINTENANCE',
          vehicle.id,
        );
      }
    }
  }

  private async lockOverdueVehicles() {
    const now = new Date();
    const overdue = await this.prisma.client.vehicle.findMany({
      where: {
        deletedAt: null,
        nextServiceDueDate: { lte: now },
        statusSubstate: VehicleSubstatus.AVAILABLE,
      },
    });
    for (const vehicle of overdue) {
      await this.prisma.client.vehicle.update({
        where: { id: vehicle.id },
        data: { statusSubstate: VehicleSubstatus.SERVICE_OVERDUE },
      });
      await this.notify.notifyVehicleUnavailable(
        vehicle.id,
        vehicle.plateNo,
        'SERVICE_OVERDUE',
      );
    }
  }

  private async generateWeeklyFuel() {
    const admin = await this.prisma.client.user.findFirst({
      where: {
        deletedAt: null,
        authorityBundle: { name: { in: ['PLATFORM_ADMIN', 'REGISTRAR'] } },
      },
      select: { id: true },
    });
    if (!admin) return;
    await this.fuel.generateWeeklyAllocations({}, admin.id);
  }

  private async markNoShowAbsences() {
    const now = new Date();
    const pending = await this.prisma.client.attendanceRecord.findMany({
      where: {
        status: PracticalAttendanceStatus.PENDING,
        checkInAt: null,
        scheduledEndAt: { lt: now },
      },
      select: {
        id: true,
        traineeUserId: true,
        trainerUserId: true,
        sessionId: true,
      },
    });
    if (!pending.length) return;
    await this.prisma.client.attendanceRecord.updateMany({
      where: { id: { in: pending.map((row) => row.id) } },
      data: { status: PracticalAttendanceStatus.ABSENT },
    });
    const recipients = await this.notify.registrarAndManagementIds();
    for (const row of pending) {
      await this.notify.notifyMany(
        [row.traineeUserId, row.trainerUserId, ...recipients],
        'Practical session absence recorded',
        'A practical training session ended without check-in and was marked absent.',
        'SESSION',
        row.sessionId,
      );
    }
  }

  private async remindTrainerDocuments() {
    const until = new Date();
    until.setDate(until.getDate() + DOCUMENT_EXPIRY_REMINDER_DAYS);
    const docs = await this.prisma.client.trainerDocument.findMany({
      where: {
        deletedAt: null,
        expiresAt: { lte: until },
        documentType: { in: ['DRIVING_LICENSE', 'INSTRUCTOR_PERMIT'] },
      },
      include: { trainerProfile: { select: { userId: true } } },
    });
    if (!docs.length) return;
    const recipients = await this.notify.registrarAndManagementIds();
    for (const doc of docs) {
      const already = await this.notify.alreadyNotifiedToday(
        doc.trainerProfile.userId,
        'Trainer license expiry reminder',
        doc.id,
      );
      if (!already) {
        await this.notify.notifyUser(
          doc.trainerProfile.userId,
          'Trainer license expiry reminder',
          `${doc.documentType.replaceAll('_', ' ').toLowerCase()} expires soon.`,
          'DOCUMENT',
          doc.id,
        );
      }
      await this.notify.notifyMany(
        recipients,
        'Trainer license expiry reminder',
        `A trainer ${doc.documentType.replaceAll('_', ' ').toLowerCase()} expires soon.`,
        'DOCUMENT',
        doc.id,
      );
    }
  }

  private async remindClassStartDates() {
    const until = new Date();
    until.setDate(until.getDate() + 2);
    const classes = await this.prisma.client.trainingClass.findMany({
      where: {
        deletedAt: null,
        status: 'FORMING',
        plannedStartAt: { lte: until, gte: new Date() },
      },
      include: {
        members: {
          include: { enrollment: { include: { traineeProfile: true } } },
        },
      },
    });
    for (const trainingClass of classes) {
      const studentIds = trainingClass.members
        .map((member) => member.enrollment.traineeProfile?.userId)
        .filter((id): id is string => Boolean(id));
      for (const studentId of studentIds) {
        const already = await this.notify.alreadyNotifiedToday(
          studentId,
          'Class starting date reminder',
          trainingClass.id,
        );
        if (already) continue;
        await this.notify.notifyUser(
          studentId,
          'Class starting date reminder',
          `Class ${trainingClass.referenceId} starts on ${trainingClass.plannedStartAt?.toISOString().slice(0, 10)}.`,
          'ENROLLMENT',
          trainingClass.id,
        );
      }
    }
  }

  private async expireWaitlistOffers() {
    const now = new Date();
    await this.prisma.client.waitlistEntry.updateMany({
      where: {
        status: 'OFFERED',
        expiresAt: { lte: now },
      },
      data: { status: 'EXPIRED' },
    });
  }

  private async runDueReportSchedules() {
    const now = new Date();
    const due = await this.prisma.client.reportSchedule.findMany({
      where: {
        isActive: true,
        OR: [{ nextRunAt: null }, { nextRunAt: { lte: now } }],
      },
      take: 20,
    });
    for (const schedule of due) {
      await this.reports.runReport(
        schedule.reportType,
        { reportType: schedule.reportType },
        schedule.createdById ?? undefined,
      );
      const next = new Date(now);
      if (schedule.frequency === 'DAILY') next.setDate(next.getDate() + 1);
      else if (schedule.frequency === 'MONTHLY')
        next.setMonth(next.getMonth() + 1);
      else next.setDate(next.getDate() + 7);
      await this.prisma.client.reportSchedule.update({
        where: { id: schedule.id },
        data: { lastRunAt: now, nextRunAt: next },
      });
    }
  }
}
