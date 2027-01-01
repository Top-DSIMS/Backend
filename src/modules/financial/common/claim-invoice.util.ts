import { ConflictException } from '@nestjs/common';
import { InvoiceStatus, Prisma } from '../../../../prisma/generated/client';

/**
 * Locks the invoice row for this transaction and confirms it can still take the
 * amount. Two payments recorded at the same moment are thereby serialized: the
 * second one re-reads the balance and is refused instead of overpaying.
 */
export async function claimInvoiceForPayment(
  db: Prisma.TransactionClient,
  invoiceId: string,
  amount: number,
): Promise<void> {
  const { count } = await db.invoice.updateMany({
    where: {
      id: invoiceId,
      status: { in: [InvoiceStatus.OPEN, InvoiceStatus.PARTIALLY_PAID] },
      amountDue: { gte: amount },
    },
    data: { updatedAt: new Date() },
  });
  if (count === 0) {
    throw new ConflictException(
      'The invoice balance has changed. Reload it and try again.',
    );
  }
}
