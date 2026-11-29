import { Prisma } from '@generated-client';
import { FinancialWebhookService } from '@/modules/financial/webhook/financial-webhook.service';
import { PrismaService } from '@/prisma/prisma.service';
import { ChapaService } from '@/modules/financial/payment-provider/chapa/chapa.service';
import { StripePaymentService } from '@/modules/financial/payment-provider/stripe/stripe-payment.service';
import { SettlementService } from '@/modules/financial/settlement/settlement.service';

describe('FinancialWebhookService', () => {
  const verifyTransaction = jest.fn();
  const constructWebhookEvent = jest.fn();
  const settleSuccessfulPayment = jest.fn();

  const build = (prismaPartial: object) => {
    const prisma = { client: prismaPartial } as unknown as PrismaService;
    const chapa = { verifyTransaction } as unknown as ChapaService;
    const stripe = {
      constructWebhookEvent,
    } as unknown as StripePaymentService;
    const settlement = {
      settleSuccessfulPayment,
    } as unknown as SettlementService;
    return new FinancialWebhookService(prisma, chapa, stripe, settlement);
  };

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('handleChapaTrxRef skips settlement when financial transaction already SUCCESS', async () => {
    const $transaction = jest.fn();
    verifyTransaction.mockResolvedValue({
      status: 'success',
      amount: '10',
      charge: '0',
    });
    const service = build({
      financialTransaction: {
        findFirst: jest.fn().mockResolvedValue({
          id: 'ft1',
          status: 'SUCCESS',
          amount: new Prisma.Decimal(10),
        }),
      },
      walletTopUpRequest: { findFirst: jest.fn().mockResolvedValue(null) },
      $transaction,
    });

    await service.handleChapaTrxRef('trx-ref-1');

    expect($transaction).not.toHaveBeenCalled();
  });

  it('handleStripeWebhook skips when financial transaction is already SUCCESS', async () => {
    constructWebhookEvent.mockReturnValue({
      type: 'payment_intent.succeeded',
      data: {
        object: { metadata: { financialTransactionId: 'ft-uuid' } },
      },
    });
    const $transaction = jest.fn();
    const service = build({
      financialTransaction: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'ft-uuid',
          status: 'SUCCESS',
          amount: new Prisma.Decimal(100),
        }),
      },
      $transaction,
    });

    await service.handleStripeWebhook('{}', 'sig');

    expect($transaction).not.toHaveBeenCalled();
    expect(settleSuccessfulPayment).not.toHaveBeenCalled();
  });

  it('handleStripeWebhook skips when financial transaction missing', async () => {
    constructWebhookEvent.mockReturnValue({
      type: 'payment_intent.succeeded',
      data: {
        object: { metadata: { financialTransactionId: 'missing' } },
      },
    });
    const $transaction = jest.fn();
    const service = build({
      financialTransaction: {
        findUnique: jest.fn().mockResolvedValue(null),
      },
      $transaction,
    });

    await service.handleStripeWebhook('{}', 'sig');

    expect($transaction).not.toHaveBeenCalled();
  });
});
