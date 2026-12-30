import { Module, forwardRef } from '@nestjs/common';
import { PrismaModule } from '../../prisma/prisma.module';
import { PermissionModule } from '../permission/permission.module';
import { EnrollmentModule } from '../enrollment/enrollment.module';
import { AdminWebhookController } from './webhook/admin-webhook.controller';
import { FinancialWebhookService } from './webhook/financial-webhook.service';
import { FinancialWebhooksController } from './webhook/financial-webhooks.controller';
import { FinancialCatalogModule } from './financial-catalog.module';
import { FinancialLedgerOpsModule } from './financial-ledger-ops.module';
import { FinancialWalletsModule } from './financial-wallets.module';
import { NotificationModule } from '../notification/notification.module';
import { OpsNotifyService } from '../operations/ops-notify.service';

@Module({
  imports: [
    PrismaModule,
    PermissionModule,
    FinancialWalletsModule,
    FinancialCatalogModule,
    FinancialLedgerOpsModule,
    forwardRef(() => EnrollmentModule),
    NotificationModule,
  ],
  controllers: [AdminWebhookController, FinancialWebhooksController],
  providers: [FinancialWebhookService, OpsNotifyService],
  exports: [FinancialWebhookService],
})
export class FinancialWebhooksModule {}
