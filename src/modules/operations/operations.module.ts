import { Module } from '@nestjs/common';
import { NotificationModule } from '../notification/notification.module';
import { SchoolFinanceModule } from '../financial/school-finance/school-finance.module';
import { FuelModule } from '../fuel/fuel.module';
import { ReportsModule } from '../reports/reports.module';
import { OpsNotifyService } from './ops-notify.service';
import { OpsReminderService } from './ops-reminder.service';

@Module({
  imports: [NotificationModule, SchoolFinanceModule, FuelModule, ReportsModule],
  providers: [OpsNotifyService, OpsReminderService],
  exports: [OpsNotifyService, OpsReminderService],
})
export class OperationsModule {}
