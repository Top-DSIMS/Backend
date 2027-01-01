import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { randomUUID } from 'crypto';
import PDFDocument from 'pdfkit';
import {
  FinancialPaymentMethod,
  FinancialTransactionIntent,
  FinancialTransactionStatus,
  InvoiceStatus,
} from '../../../../prisma/generated/client';
import { PrismaService } from '../../../prisma/prisma.service';
import { claimInvoiceForPayment } from '../common/claim-invoice.util';
import { makeReferenceId } from '../common/reference-id.util';
import { money } from '../common/money.util';
import { InvoiceService } from '../invoice/invoice.service';
import { OpsNotifyService } from '../../operations/ops-notify.service';
import { EnrollmentActivationService } from '../../enrollment/shared/enrollment-activation.service';
import {
  CreateRefundDto,
  RecordManualPaymentDto,
} from './dto/school-finance.dto';

const REFUNDABLE: FinancialTransactionStatus[] = [
  FinancialTransactionStatus.SUCCESS,
  FinancialTransactionStatus.PARTIALLY_REFUNDED,
];

@Injectable()
export class SchoolFinanceService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly invoices: InvoiceService,
    private readonly notify: OpsNotifyService,
    private readonly activation?: EnrollmentActivationService,
  ) {}

  async recordManualPayment(dto: RecordManualPaymentDto, actorUserId: string) {
    const invoice = await this.prisma.client.invoice.findUnique({
      where: { referenceId: dto.invoiceReferenceId },
    });
    if (!invoice) throw new NotFoundException('Invoice not found');
    if (
      invoice.status !== InvoiceStatus.OPEN &&
      invoice.status !== InvoiceStatus.PARTIALLY_PAID
    ) {
      throw new BadRequestException(`Invoice is ${invoice.status}`);
    }
    if (money(dto.amount).gt(invoice.amountDue)) {
      throw new BadRequestException('Payment exceeds outstanding balance');
    }

    const methodMap: Record<string, FinancialPaymentMethod> = {
      CASH: FinancialPaymentMethod.MANUAL,
      MOBILE_MONEY: FinancialPaymentMethod.MOBILE_MONEY,
      BANK_TRANSFER: FinancialPaymentMethod.BANK_TRANSFER,
    };

    const tx = await this.prisma.client.$transaction(async (db) => {
      await claimInvoiceForPayment(db, invoice.id, dto.amount);
      const created = await db.financialTransaction.create({
        data: {
          referenceId: makeReferenceId('TXN'),
          userId: invoice.userId,
          invoiceId: invoice.id,
          currencyCode: invoice.currencyCode,
          amount: dto.amount,
          netAmount: dto.amount,
          paymentMethod: methodMap[dto.method],
          externalRef: dto.externalRef,
          status: FinancialTransactionStatus.SUCCESS,
          intent: FinancialTransactionIntent.PAY_INVOICE,
          idempotencyKey: randomUUID(),
          paidAt: new Date(),
          settlementEntityType: 'INVOICE',
          settlementEntityId: invoice.id,
          metadata: { recordedBy: actorUserId, method: dto.method },
        },
      });
      const settled = await this.invoices.markPaidFromPayment(
        db,
        invoice.id,
        dto.amount.toFixed(4),
      );
      // A part payment leaves the installment due.
      if (settled.status === InvoiceStatus.PAID) {
        await db.installmentDue.updateMany({
          where: { invoiceId: invoice.id },
          data: { status: 'PAID', paidAt: new Date() },
        });
      }
      return created;
    });

    await this.activation?.activateAfterInvoicePaid(invoice.id, actorUserId);

    await this.notify.notifyUser(
      invoice.userId,
      'Payment recorded',
      `A ${dto.method} payment of ${dto.amount} ${invoice.currencyCode} was recorded for invoice ${invoice.referenceId}.`,
      'PAYMENT',
      tx.id,
      actorUserId,
    );
    return tx;
  }

  async outstanding(userId?: string) {
    const invoices = await this.prisma.client.invoice.findMany({
      where: {
        userId,
        status: { in: [InvoiceStatus.OPEN, InvoiceStatus.PARTIALLY_PAID] },
      },
      include: {
        user: {
          select: { id: true, firstName: true, lastName: true, email: true },
        },
      },
      orderBy: { dueAt: 'asc' },
    });
    const totalDue = invoices.reduce(
      (sum, inv) => sum + Number(inv.amountDue),
      0,
    );
    return {
      totalDue,
      invoices: invoices.map((inv) => ({
        ...inv,
        paymentStatus: Number(inv.amountPaid) > 0 ? 'Partially Paid' : 'Unpaid',
      })),
    };
  }

  async paymentStatusForUser(userId: string) {
    const invoices = await this.prisma.client.invoice.findMany({
      where: { userId, status: { not: InvoiceStatus.VOID } },
      orderBy: { createdAt: 'desc' },
    });
    const amountDue = invoices.reduce(
      (sum, inv) => sum + Number(inv.amountDue),
      0,
    );
    const amountPaid = invoices.reduce(
      (sum, inv) => sum + Number(inv.amountPaid),
      0,
    );
    const paymentStatus =
      amountDue <= 0 && amountPaid > 0
        ? 'Paid'
        : amountPaid > 0
          ? 'Partially Paid'
          : 'Unpaid';
    return { userId, paymentStatus, amountDue, amountPaid, invoices };
  }

  paymentHistory(userId: string) {
    return this.prisma.client.financialTransaction.findMany({
      where: { userId },
      include: { invoice: true, refunds: true },
      orderBy: { createdAt: 'desc' },
    });
  }

  async sendPaymentReminders() {
    const { invoices } = await this.outstanding();
    let reminded = 0;
    for (const invoice of invoices) {
      const already = await this.notify.alreadyNotifiedToday(
        invoice.userId,
        'Outstanding payment reminder',
        invoice.id,
      );
      if (already) continue;
      const deadline = invoice.dueAt
        ? ` Payment is due by ${invoice.dueAt.toISOString().slice(0, 10)}.`
        : '';
      await this.notify.notifyUser(
        invoice.userId,
        'Outstanding payment reminder',
        `Invoice ${invoice.referenceId} has an outstanding balance of ${invoice.amountDue} ${invoice.currencyCode}.${deadline}`,
        'PAYMENT',
        invoice.id,
      );
      reminded += 1;
    }

    const overdueDues = await this.prisma.client.installmentDue.findMany({
      where: {
        status: { in: ['DUE', 'OVERDUE', 'UPCOMING'] },
        dueDate: { lte: new Date() },
        paidAt: null,
      },
      include: {
        installmentPlan: {
          include: { enrollment: { include: { traineeProfile: true } } },
        },
      },
    });
    for (const due of overdueDues) {
      await this.prisma.client.installmentDue.update({
        where: { id: due.id },
        data: { status: 'OVERDUE' },
      });
      const userId = due.installmentPlan.enrollment.traineeProfile.userId;
      const already = await this.notify.alreadyNotifiedToday(
        userId,
        'Installment payment overdue',
        due.id,
      );
      if (already) continue;
      await this.notify.notifyUser(
        userId,
        'Installment payment overdue',
        `Installment ${due.sequence} of ${due.amount} is overdue.`,
        'PAYMENT',
        due.id,
      );
      reminded += 1;
    }
    return { reminded };
  }

  async refund(dto: CreateRefundDto, actorUserId: string) {
    const transaction = dto.transactionReferenceId
      ? await this.prisma.client.financialTransaction.findUnique({
          where: { referenceId: dto.transactionReferenceId },
        })
      : dto.invoiceReferenceId
        ? await this.prisma.client.financialTransaction.findFirst({
            where: {
              invoice: { referenceId: dto.invoiceReferenceId },
              status: { in: REFUNDABLE },
            },
            orderBy: { createdAt: 'desc' },
          })
        : null;
    if (!transaction) {
      throw new NotFoundException('Paid transaction not found');
    }
    if (!REFUNDABLE.includes(transaction.status)) {
      throw new BadRequestException(
        `A ${transaction.status} transaction cannot be refunded`,
      );
    }

    const refund = await this.prisma.client.$transaction(async (db) => {
      // Lock the payment so concurrent refunds see each other's amounts.
      const { count } = await db.financialTransaction.updateMany({
        where: { id: transaction.id, status: { in: REFUNDABLE } },
        data: { updatedAt: new Date() },
      });
      if (count === 0) {
        throw new ConflictException('The transaction was already refunded');
      }
      const earlier = await db.refundRecord.aggregate({
        where: { transactionId: transaction.id, status: 'COMPLETED' },
        _sum: { amount: true },
      });
      const refundedTotal = money(dto.amount).add(earlier._sum.amount ?? 0);
      if (refundedTotal.gt(transaction.amount)) {
        throw new BadRequestException('Refund exceeds transaction amount');
      }
      const record = await db.refundRecord.create({
        data: {
          referenceId: makeReferenceId('RFD'),
          transactionId: transaction.id,
          amount: dto.amount,
          currencyCode: transaction.currencyCode,
          status: 'COMPLETED',
          reason: dto.reason,
          processedAt: new Date(),
          metadata: { recordedBy: actorUserId },
        },
      });

      const fullyRefunded = refundedTotal.gte(transaction.amount);
      await db.financialTransaction.update({
        where: { id: transaction.id },
        data: {
          status: fullyRefunded
            ? FinancialTransactionStatus.REFUNDED
            : FinancialTransactionStatus.PARTIALLY_REFUNDED,
        },
      });

      if (transaction.invoiceId) {
        const invoice = await db.invoice.findUnique({
          where: { id: transaction.invoiceId },
        });
        if (invoice) {
          const amountRefunded = invoice.amountRefunded.add(dto.amount);
          const amountPaid = invoice.amountPaid.sub(dto.amount);
          await db.invoice.update({
            where: { id: invoice.id },
            data: {
              amountRefunded,
              amountPaid: amountPaid.lt(0) ? 0 : amountPaid,
              amountDue: invoice.total.sub(amountPaid.lt(0) ? 0 : amountPaid),
              status: amountPaid.lte(0)
                ? InvoiceStatus.REFUNDED
                : InvoiceStatus.PARTIALLY_PAID,
            },
          });
          if (amountPaid.lte(0)) {
            await db.installmentDue.updateMany({
              where: { invoiceId: invoice.id },
              data: { status: 'DUE', paidAt: null },
            });
          }
        }
      }
      return record;
    });

    await this.notify.notifyUser(
      transaction.userId,
      'Payment refunded',
      `A refund of ${dto.amount} ${transaction.currencyCode} was recorded.`,
      'PAYMENT',
      refund.id,
      actorUserId,
    );
    return refund;
  }

  listRefunds() {
    return this.prisma.client.refundRecord.findMany({
      include: { transaction: true },
      orderBy: { createdAt: 'desc' },
    });
  }

  async invoicePdf(referenceId: string, userId?: string) {
    const invoice = await this.prisma.client.invoice.findFirst({
      where: userId ? { referenceId, userId } : { referenceId },
      include: { chargeItems: true, user: true },
    });
    if (!invoice) throw new NotFoundException('Invoice not found');

    const doc = new PDFDocument({ size: 'A4', margin: 50 });
    const chunks: Buffer[] = [];
    doc.on('data', (c: Buffer) => chunks.push(c));
    const done = new Promise<Buffer>((resolve, reject) => {
      doc.on('end', () => resolve(Buffer.concat(chunks)));
      doc.on('error', reject);
    });
    doc.fontSize(18).text('Training invoice', { underline: true });
    doc.moveDown();
    doc.fontSize(11).text(`Invoice: ${invoice.referenceId}`);
    doc.text(`Student: ${invoice.user.firstName} ${invoice.user.lastName}`);
    doc.text(`Status: ${invoice.status}`);
    doc.text(
      `Issued: ${invoice.issuedAt?.toISOString() ?? invoice.createdAt.toISOString()}`,
    );
    doc.moveDown();
    for (const item of invoice.chargeItems) {
      doc.text(
        `${item.description}  x${item.quantity.toString()}  ${item.amount.toString()} ${invoice.currencyCode}`,
      );
    }
    doc.moveDown();
    doc.text(`Total: ${invoice.total.toString()} ${invoice.currencyCode}`);
    doc.text(`Paid: ${invoice.amountPaid.toString()} ${invoice.currencyCode}`);
    doc.text(
      `Outstanding: ${invoice.amountDue.toString()} ${invoice.currencyCode}`,
    );
    doc.end();
    const pdf = await done;
    return { fileName: `${invoice.referenceId}.pdf`, pdf };
  }

  paymentHistoryForUser(userId: string) {
    return this.paymentHistory(userId);
  }

  async receiptPdf(referenceId: string, userId?: string) {
    const tx = await this.prisma.client.financialTransaction.findFirst({
      where: {
        referenceId,
        ...(userId ? { userId } : {}),
        status: {
          in: [
            FinancialTransactionStatus.SUCCESS,
            FinancialTransactionStatus.PARTIALLY_REFUNDED,
            FinancialTransactionStatus.REFUNDED,
          ],
        },
      },
      include: { invoice: true, user: true },
    });
    if (!tx) throw new NotFoundException('Payment receipt not found');

    const doc = new PDFDocument({ size: 'A4', margin: 50 });
    const chunks: Buffer[] = [];
    doc.on('data', (c: Buffer) => chunks.push(c));
    const done = new Promise<Buffer>((resolve, reject) => {
      doc.on('end', () => resolve(Buffer.concat(chunks)));
      doc.on('error', reject);
    });
    doc.fontSize(18).text('Payment receipt', { underline: true });
    doc.moveDown();
    doc.fontSize(11).text(`Receipt: ${tx.referenceId}`);
    doc.text(`Student: ${tx.user.firstName} ${tx.user.lastName}`);
    doc.text(`Invoice: ${tx.invoice?.referenceId ?? 'n/a'}`);
    doc.text(`Method: ${tx.paymentMethod}`);
    doc.text(`Amount: ${tx.amount.toString()} ${tx.currencyCode}`);
    doc.text(`Status: ${tx.status}`);
    doc.text(
      `Paid at: ${tx.paidAt?.toISOString() ?? tx.createdAt.toISOString()}`,
    );
    if (tx.externalRef) doc.text(`Reference: ${tx.externalRef}`);
    doc.end();
    const pdf = await done;
    return { fileName: `${tx.referenceId}-receipt.pdf`, pdf };
  }
}
