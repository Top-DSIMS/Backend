import { Module } from '@nestjs/common';
import { PrismaModule } from '../../prisma/prisma.module';
import { PermissionModule } from '../permission/permission.module';
import { AdminWebhookController } from './webhook/admin-webhook.controller';
import { FinancialWebhookService } from './webhook/financial-webhook.service';
import { FinancialWebhooksController } from './webhook/financial-webhooks.controller';
import { FinancialCatalogModule } from './financial-catalog.module';
import { FinancialLedgerOpsModule } from './financial-ledger-ops.module';
import { FinancialWalletsModule } from './financial-wallets.module';

@Module({
  imports: [
    PrismaModule,
    PermissionModule,
    FinancialWalletsModule,
    FinancialCatalogModule,
    FinancialLedgerOpsModule,
  ],
  controllers: [AdminWebhookController, FinancialWebhooksController],
  providers: [FinancialWebhookService],
  exports: [FinancialWebhookService],
})
export class FinancialWebhooksModule {}
