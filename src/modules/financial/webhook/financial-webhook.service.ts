import { ForbiddenException, Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../../prisma/prisma.service';
import { ChapaService } from '../payment-provider/chapa/chapa.service';
import { StripePaymentService } from '../payment-provider/stripe/stripe-payment.service';
import { SettlementService } from '../settlement/settlement.service';
import { money } from '../common/money.util';
import { Env } from '../../../utils/env';
import { EnrollmentActivationService } from '../../enrollment/shared/enrollment-activation.service';
import { OpsNotifyService } from '../../operations/ops-notify.service';
import type { ChapaVerifyOtpDto } from './dto/chapa-verify-otp.dto';
import { resolveChapaTransferWebhookSecurity } from './chapa-webhook-security.util';

@Injectable()
export class FinancialWebhookService {
  private readonly logger = new Logger(FinancialWebhookService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly chapa: ChapaService,
    private readonly stripe: StripePaymentService,
    private readonly settlement: SettlementService,
    private readonly activation?: EnrollmentActivationService,
    private readonly notify?: OpsNotifyService,
  ) {}

  async handleChapaTrxRef(trxRef: string): Promise<void> {
    const verified = await this.chapa.verifyTransaction(trxRef);
    if (verified.status === 'pending') {
      this.logger.log(`Chapa trx ${trxRef} is still pending`);
      return;
    }
    const ok =
      verified.status === 'success' || verified.status === 'successful';
    if (!ok) {
      throw new Error(`Chapa verify failed: ${verified.status}`);
    }

    const ft = await this.prisma.client.financialTransaction.findFirst({
      where: { externalRef: trxRef, providerSlug: 'chapa' },
    });
    if (ft?.status === 'SUCCESS') {
      this.logger.log(`Chapa trx ${trxRef} already settled`);
      return;
    }
    if (ft) {
      const paid = money(verified.amount ?? ft.amount.toString());
      if (!paid.eq(ft.amount)) {
        this.logger.warn(`Chapa amount mismatch for ${trxRef}`);
      }
      const fee = money(verified.charge ?? '0');
      await this.prisma.client.$transaction(async (tx) => {
        await this.settlement.settleSuccessfulPayment(tx, {
          financialTransactionId: ft.id,
          paidAmount: paid,
          providerFee: fee,
        });
      });
      if (ft.invoiceId) {
        await this.activation?.activateAfterInvoicePaid(ft.invoiceId);
      }
      await this.notify?.notifyUser(
        ft.userId,
        'Payment recorded',
        `An online payment of ${ft.amount} ${ft.currencyCode} was received.`,
        'PAYMENT',
        ft.id,
      );
      return;
    }

    const topUp = await this.prisma.client.walletTopUpRequest.findFirst({
      where: { referenceId: trxRef },
    });
    if (topUp) {
      await this.prisma.client.$transaction(async (tx) => {
        await this.settlement.settleTopUpSuccess(tx, {
          topUpRequestId: topUp.id,
          externalTxRef: trxRef,
        });
      });
      return;
    }

    this.logger.warn(`Chapa webhook: no transaction or top-up for ${trxRef}`);
  }

  private chapaTransferSignatureValid(
    rawBody: string,
    headerSig: string | undefined,
  ): boolean {
    return resolveChapaTransferWebhookSecurity({
      rawBody,
      headerSig,
      webhookSecret: Env.chapaWebhookSecret,
      nodeEnv: Env.nodeEnv,
      warn: (m) => this.logger.warn(m),
    });
  }

  /**
   * Chapa transfer approval callback. Verifies `Chapa-Signature` as hex HMAC-SHA256
   * of the raw request body when `CHAPA_WEBHOOK_SECRET` is set.
   */
  async handleChapaTransferApproval(
    rawBody: string,
    signature: string | undefined,
    body: unknown,
  ): Promise<{ ok: boolean }> {
    if (!this.chapaTransferSignatureValid(rawBody, signature)) {
      throw new ForbiddenException('Invalid Chapa signature');
    }
    this.logger.log(
      `Chapa transfer approval webhook: ${JSON.stringify(body).slice(0, 2000)}`,
    );
    return { ok: true };
  }

  handleChapaVerifyOtp(dto: ChapaVerifyOtpDto) {
    const transferRef = dto.transfer_reference ?? dto.trx_ref ?? '';
    return this.chapa.verifyTransferOtp(transferRef, dto.otp);
  }

  async handleStripeWebhook(
    rawBody: string | Buffer,
    signature: string | undefined,
  ): Promise<void> {
    const sig = signature ?? '';
    const event = this.stripe.constructWebhookEvent(rawBody, sig);
    if (event.type !== 'payment_intent.succeeded') {
      this.logger.log(`Stripe webhook ignored type ${event.type}`);
      return;
    }
    const pi = event.data.object as { metadata?: Record<string, string> };
    const ftId = pi.metadata?.financialTransactionId;
    if (!ftId) {
      this.logger.warn('Stripe PI missing financialTransactionId metadata');
      return;
    }
    const ft = await this.prisma.client.financialTransaction.findUnique({
      where: { id: ftId },
    });
    if (!ft || ft.status === 'SUCCESS') return;
    const paid = ft.amount;
    await this.prisma.client.$transaction(async (tx) => {
      await this.settlement.settleSuccessfulPayment(tx, {
        financialTransactionId: ft.id,
        paidAmount: paid,
        providerFee: money(0),
      });
    });
    if (ft.invoiceId) {
      await this.activation?.activateAfterInvoicePaid(ft.invoiceId);
    }
    await this.notify?.notifyUser(
      ft.userId,
      'Payment recorded',
      `An online payment of ${ft.amount} ${ft.currencyCode} was received.`,
      'PAYMENT',
      ft.id,
    );
  }
}
