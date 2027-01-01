import { BadRequestException, ConflictException } from '@nestjs/common';
import { claimInvoiceForPayment } from '@/modules/financial/common/claim-invoice.util';
import { SchoolFinanceService } from '@/modules/financial/school-finance/school-finance.service';
import { Prisma } from '../../../../../prisma/generated/client';

jest.mock('better-auth', () => ({ betterAuth: jest.fn() }), { virtual: true });

describe('claimInvoiceForPayment', () => {
  const db = (count: number) => ({
    invoice: { updateMany: jest.fn().mockResolvedValue({ count }) },
  });

  it('only accepts an open invoice with enough balance', async () => {
    const tx = db(1);
    await claimInvoiceForPayment(tx as never, 'i1', 50);
    expect(tx.invoice.updateMany.mock.calls[0][0].where).toEqual({
      id: 'i1',
      status: { in: ['OPEN', 'PARTIALLY_PAID'] },
      amountDue: { gte: 50 },
    });
  });

  it('refuses when a concurrent payment took the balance', async () => {
    await expect(
      claimInvoiceForPayment(db(0) as never, 'i1', 50),
    ).rejects.toThrow(ConflictException);
  });
});

describe('SchoolFinanceService.refund', () => {
  const setup = (status: string, refunded: number) => {
    const tx = {
      financialTransaction: {
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      refundRecord: {
        aggregate: jest.fn().mockResolvedValue({
          _sum: { amount: new Prisma.Decimal(refunded) },
        }),
        create: jest.fn(),
      },
    };
    const service = Object.create(
      SchoolFinanceService.prototype,
    ) as SchoolFinanceService;
    Object.assign(service, {
      prisma: {
        client: {
          financialTransaction: {
            findUnique: jest.fn().mockResolvedValue({
              id: 't1',
              status,
              amount: new Prisma.Decimal(100),
            }),
          },
          $transaction: (fn: (db: unknown) => unknown) => fn(tx),
        },
      },
    });
    return { service, tx };
  };
  const dto = { transactionReferenceId: 'TX', amount: 60, reason: 'x' };

  it('counts earlier refunds against the amount paid', async () => {
    const { service, tx } = setup('PARTIALLY_REFUNDED', 50);
    await expect(service.refund(dto as never, 'u1')).rejects.toThrow(
      'Refund exceeds transaction amount',
    );
    expect(tx.refundRecord.create).not.toHaveBeenCalled();
  });

  it('refuses a payment that never succeeded', async () => {
    const { service } = setup('PENDING', 0);
    await expect(service.refund(dto as never, 'u1')).rejects.toThrow(
      BadRequestException,
    );
  });
});
