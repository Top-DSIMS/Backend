import { Module } from '@nestjs/common';
import { FinancialCatalogModule } from './financial-catalog.module';
import { FinancialLedgerOpsModule } from './financial-ledger-ops.module';
import { FinancialWalletsModule } from './financial-wallets.module';
import { FinancialWebhooksModule } from './financial-webhooks.module';

/**
 * Financial domain: composed of wallet, catalog (currency/fees/providers),
 * ledger operations (invoices, payouts, top-ups, settlement), and webhooks.
 */
@Module({
  imports: [
    FinancialWalletsModule,
    FinancialCatalogModule,
    FinancialLedgerOpsModule,
    FinancialWebhooksModule,
  ],
  exports: [
    FinancialCatalogModule,
    FinancialLedgerOpsModule,
    FinancialWalletsModule,
  ],
})
export class FinancialModule {}
