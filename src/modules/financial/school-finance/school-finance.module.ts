import { Module, forwardRef } from '@nestjs/common';
import { NotificationModule } from '../../notification/notification.module';
import { PermissionModule } from '../../permission/permission.module';
import { OpsNotifyService } from '../../operations/ops-notify.service';
import { EnrollmentModule } from '../../enrollment/enrollment.module';
import { InvoiceService } from '../invoice/invoice.service';
import { FeeCalculatorService } from '../common/fee-calculator.service';
import { SchoolFinanceController } from './school-finance.controller';
import { SchoolFinanceService } from './school-finance.service';

@Module({
  imports: [
    PermissionModule,
    NotificationModule,
    forwardRef(() => EnrollmentModule),
  ],
  controllers: [SchoolFinanceController],
  providers: [
    SchoolFinanceService,
    OpsNotifyService,
    InvoiceService,
    FeeCalculatorService,
  ],
  exports: [SchoolFinanceService],
})
export class SchoolFinanceModule {}
