import { Module } from '@nestjs/common';
import { PrismaModule } from '../../prisma/prisma.module';
import { PermissionModule } from '../permission/permission.module';
import { AdminFinancialTransactionController } from './financial-transaction/admin-financial-transaction.controller';
import { FinancialTransactionController } from './financial-transaction/financial-transaction.controller';
import { FinancialTransactionService } from './financial-transaction/financial-transaction.service';
import { AdminInvoiceController } from './invoice/admin-invoice.controller';
import { InvoiceController } from './invoice/invoice.controller';
import { InvoiceService } from './invoice/invoice.service';
import { AdminPayoutBankAccountController } from './payout-bank/admin-payout-bank.controller';
import { PayoutBankAccountController } from './payout-bank/payout-bank-account.controller';
import { PayoutBankAccountService } from './payout-bank/payout-bank-account.service';
import { AdminPayoutController } from './payout/admin-payout.controller';
import { PayoutController } from './payout/payout.controller';
import { PayoutService } from './payout/payout.service';
import { ReceiptController } from './receipt/receipt.controller';
import { ReceiptService } from './receipt/receipt.service';
import { SettlementService } from './settlement/settlement.service';
import { AdminTopUpController } from './topup/admin-topup.controller';
import { TopUpController } from './topup/topup.controller';
import { TopUpService } from './topup/topup.service';
import { WebhookEventService } from './webhook/webhook-event.service';
import { FinancialCatalogModule } from './financial-catalog.module';
import { FinancialWalletsModule } from './financial-wallets.module';

@Module({
  imports: [
    PrismaModule,
    PermissionModule,
    FinancialWalletsModule,
    FinancialCatalogModule,
  ],
  controllers: [
    AdminFinancialTransactionController,
    AdminInvoiceController,
    AdminPayoutBankAccountController,
    AdminPayoutController,
    AdminTopUpController,
    FinancialTransactionController,
    InvoiceController,
    PayoutBankAccountController,
    PayoutController,
    ReceiptController,
    TopUpController,
  ],
  providers: [
    FinancialTransactionService,
    InvoiceService,
    PayoutBankAccountService,
    PayoutService,
    ReceiptService,
    SettlementService,
    TopUpService,
    WebhookEventService,
  ],
  exports: [
    FinancialTransactionService,
    InvoiceService,
    PayoutBankAccountService,
    PayoutService,
    ReceiptService,
    SettlementService,
    TopUpService,
    WebhookEventService,
  ],
})
export class FinancialLedgerOpsModule {}
