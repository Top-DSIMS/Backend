import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { randomUUID } from 'crypto';
import { PrismaService } from '../../../prisma/prisma.service';
import { makeReferenceId } from '../common/reference-id.util';
import { money } from '../common/money.util';
import { FinancialSettingsService } from '../financial-settings/financial-settings.service';
import { ChapaService } from '../payment-provider/chapa/chapa.service';
import { StripePaymentService } from '../payment-provider/stripe/stripe-payment.service';
import { Env } from '../../../utils/env';

@Injectable()
export class FinancialTransactionService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly financialSettings: FinancialSettingsService,
    private readonly chapa: ChapaService,
    private readonly stripe: StripePaymentService,
  ) {}

  async getByReferenceForUser(referenceId: string, userId: string) {
    const row = await this.prisma.client.financialTransaction.findFirst({
      where: { referenceId, userId },
      include: { invoice: { include: { chargeItems: true } } },
    });
    if (!row) throw new NotFoundException('Transaction not found');
    return row;
  }

  async listForUser(userId: string, limit: number, offset: number) {
    const [data, total] = await Promise.all([
      this.prisma.client.financialTransaction.findMany({
        where: { userId },
        orderBy: { createdAt: 'desc' },
        take: limit,
        skip: offset,
      }),
      this.prisma.client.financialTransaction.count({ where: { userId } }),
    ]);
    return { data, total };
  }

  async createInvoiceCheckoutSession(params: {
    userId: string;
    userEmail: string;
    invoiceReferenceId: string;
    returnUrl?: string;
    idempotencyKey?: string;
  }) {
    const inv = await this.prisma.client.invoice.findFirst({
      where: {
        referenceId: params.invoiceReferenceId,
        userId: params.userId,
        status: { in: ['OPEN', 'PARTIALLY_PAID'] },
      },
    });
    if (!inv) {
      throw new BadRequestException('Invoice not found or not payable');
    }
    if (inv.amountDue.lte(0)) {
      throw new BadRequestException('Nothing to pay');
    }

    const settings = await this.financialSettings.get();
    const defaults =
      (settings.defaultProviderByCurrency as Record<string, string> | null) ??
      {};
    const provider =
      defaults[inv.currencyCode] ??
      (inv.currencyCode === 'ETB' ? 'chapa' : 'stripe');

    const idem = params.idempotencyKey ?? randomUUID();
    const existing = await this.prisma.client.financialTransaction.findUnique({
      where: { idempotencyKey: idem },
    });
    if (existing?.callbackUrl) {
      return {
        referenceId: existing.referenceId,
        callbackUrl: existing.callbackUrl,
        provider: existing.providerSlug,
      };
    }

    const baseUrl = Env.financialPublicBaseUrl;
    const callbackUrl = `${baseUrl}/api/v1/financial/webhooks/chapa/callback`;

    if (provider === 'chapa') {
      const txRef = makeReferenceId('TXN');
      const ft = await this.prisma.client.financialTransaction.create({
        data: {
          referenceId: makeReferenceId('FT'),
          userId: params.userId,
          invoiceId: inv.id,
          currencyCode: inv.currencyCode,
          amount: inv.amountDue,
          feeAmount: money(0),
          netAmount: inv.amountDue,
          paymentMethod: 'CHAPA',
          providerSlug: 'chapa',
          externalRef: txRef,
          status: 'PENDING',
          intent: 'PAY_INVOICE',
          idempotencyKey: idem,
          callbackUrl: '',
          returnUrl: params.returnUrl,
          settlementEntityType: 'INVOICE',
          settlementEntityId: inv.id,
        },
      });
      const init = await this.chapa.initializeTransaction({
        amount: inv.amountDue.toFixed(2),
        currency: inv.currencyCode,
        email: params.userEmail,
        txRef,
        callbackUrl,
        returnUrl: params.returnUrl,
        customization: { title: `Invoice ${inv.referenceId}` },
      });
      await this.prisma.client.financialTransaction.update({
        where: { id: ft.id },
        data: { callbackUrl: init.checkoutUrl },
      });
      return {
        referenceId: ft.referenceId,
        callbackUrl: init.checkoutUrl,
        provider: 'chapa',
        txRef,
      };
    }

    if (provider === 'stripe') {
      const currency = await this.prisma.client.currency.findUnique({
        where: { code: inv.currencyCode },
      });
      const decimals = currency?.decimalPlaces ?? 2;
      const minor = inv.amountDue.mul(10 ** decimals).toNumber();
      const ft = await this.prisma.client.financialTransaction.create({
        data: {
          referenceId: makeReferenceId('FT'),
          userId: params.userId,
          invoiceId: inv.id,
          currencyCode: inv.currencyCode,
          amount: inv.amountDue,
          feeAmount: money(0),
          netAmount: inv.amountDue,
          paymentMethod: 'STRIPE',
          providerSlug: 'stripe',
          status: 'PENDING',
          intent: 'PAY_INVOICE',
          idempotencyKey: idem,
          returnUrl: params.returnUrl,
          settlementEntityType: 'INVOICE',
          settlementEntityId: inv.id,
        },
      });
      const pi = await this.stripe.createPaymentIntent({
        amountMinorUnits: Math.round(minor),
        currency: inv.currencyCode,
        metadata: {
          financialTransactionId: ft.id,
          invoiceId: inv.id,
        },
        idempotencyKey: idem,
      });
      await this.prisma.client.financialTransaction.update({
        where: { id: ft.id },
        data: { externalRef: pi.paymentIntentId, callbackUrl: pi.clientSecret },
      });
      return {
        referenceId: ft.referenceId,
        clientSecret: pi.clientSecret,
        paymentIntentId: pi.paymentIntentId,
        provider: 'stripe',
      };
    }

    throw new BadRequestException(`Unsupported provider: ${provider}`);
  }
}
