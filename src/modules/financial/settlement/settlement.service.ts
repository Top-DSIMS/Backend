import { Injectable, BadRequestException } from '@nestjs/common';
import { Prisma } from '../../../../prisma/generated/client';
import { InvoiceService } from '../invoice/invoice.service';
import { WalletService } from '../wallet/wallet.service';
import { WalletLedgerService } from '../wallet/wallet-ledger.service';
import { FinancialSettingsService } from '../financial-settings/financial-settings.service';
import { money } from '../common/money.util';

/**
 * Runs domain settlement after a successful external payment (inside DB transaction).
 */
@Injectable()
export class SettlementService {
  constructor(
    private readonly invoiceService: InvoiceService,
    private readonly walletService: WalletService,
    private readonly ledger: WalletLedgerService,
    private readonly financialSettings: FinancialSettingsService,
  ) {}

  async settleSuccessfulPayment(
    tx: Prisma.TransactionClient,
    params: {
      financialTransactionId: string;
      paidAmount: Prisma.Decimal;
      providerFee?: Prisma.Decimal;
    },
  ) {
    const ft = await tx.financialTransaction.findUnique({
      where: { id: params.financialTransactionId },
    });
    if (!ft || ft.intent !== 'PAY_INVOICE' || !ft.invoiceId) {
      throw new BadRequestException(
        'Invalid transaction for invoice settlement',
      );
    }
    await this.invoiceService.markPaidFromPayment(
      tx,
      ft.invoiceId,
      params.paidAmount,
    );
    await tx.installmentDue.updateMany({
      where: { invoiceId: ft.invoiceId },
      data: { status: 'PAID', paidAt: new Date() },
    });

    const fee = params.providerFee ?? money(0);
    if (fee.gt(0)) {
      const platformWallet =
        await this.walletService.getOrCreatePlatformWalletTx(tx);
      await this.ledger.postEntry(
        tx,
        {
          walletId: platformWallet.id,
          currencyCode: ft.currencyCode,
          type: 'FEE',
          sourceType: 'PAYMENT_PROVIDER',
          amount: fee,
          description: `Provider fee for ${ft.referenceId}`,
          paymentTransactionId: ft.id,
          relatedEntityType: 'FinancialTransaction',
          relatedEntityId: ft.id,
        },
        true,
      );
    }

    return tx.financialTransaction.update({
      where: { id: ft.id },
      data: {
        status: 'SUCCESS',
        paidAt: new Date(),
        feeAmount: fee,
        netAmount: params.paidAmount.sub(fee),
      },
    });
  }

  async settleTopUpSuccess(
    tx: Prisma.TransactionClient,
    params: { topUpRequestId: string; externalTxRef: string },
  ) {
    const req = await tx.walletTopUpRequest.findUnique({
      where: { id: params.topUpRequestId },
    });
    if (!req || (req.status !== 'PENDING' && req.status !== 'PROCESSING')) {
      throw new BadRequestException('Invalid top-up request');
    }
    const settings = await this.financialSettings.get();
    const wallet = await tx.wallet.findUnique({ where: { id: req.walletId } });
    if (!wallet) throw new BadRequestException('Wallet missing');

    await this.ledger.postEntry(
      tx,
      {
        walletId: wallet.id,
        currencyCode: req.currencyCode,
        type: 'TOPUP',
        sourceType: 'TOPUP',
        amount: req.amount,
        description: `Top-up ${req.referenceId}`,
        externalTransactionId: params.externalTxRef,
      },
      settings.walletAllowNegativeBalance,
    );

    return tx.walletTopUpRequest.update({
      where: { id: req.id },
      data: {
        status: 'COMPLETED',
        completedAt: new Date(),
        externalTransactionId: params.externalTxRef,
      },
    });
  }
}
