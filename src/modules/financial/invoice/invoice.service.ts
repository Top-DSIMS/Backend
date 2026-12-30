import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InvoiceStatus, Prisma } from '../../../../prisma/generated/client';
import { PrismaService } from '../../../prisma/prisma.service';
import { makeReferenceId } from '../common/reference-id.util';
import { money } from '../common/money.util';
import { FeeCalculatorService } from '../common/fee-calculator.service';

@Injectable()
export class InvoiceService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly fees: FeeCalculatorService,
  ) {}

  async createDraft(params: {
    userId: string;
    currencyCode: string;
    relatedEntityType?: string;
    relatedEntityId?: string;
    dueAt?: Date;
  }) {
    return this.prisma.client.invoice.create({
      data: {
        referenceId: makeReferenceId('INV'),
        userId: params.userId,
        currencyCode: params.currencyCode.toUpperCase(),
        status: 'DRAFT',
        dueAt: params.dueAt,
        relatedEntityType: params.relatedEntityType,
        relatedEntityId: params.relatedEntityId,
      },
    });
  }

  async addChargeItem(params: {
    invoiceId: string;
    userId: string;
    description: string;
    quantity: string;
    unitAmount: string;
    type?:
      | 'PRODUCT'
      | 'SERVICE'
      | 'SUBSCRIPTION'
      | 'FEE'
      | 'TAX'
      | 'DISCOUNT'
      | 'ADJUSTMENT';
  }) {
    const inv = await this.prisma.client.invoice.findFirst({
      where: { id: params.invoiceId, userId: params.userId },
      include: { chargeItems: true },
    });
    if (!inv) throw new NotFoundException('Invoice not found');
    if (inv.status !== 'DRAFT') {
      throw new BadRequestException('Invoice is not editable');
    }
    const qty = money(params.quantity);
    const unit = money(params.unitAmount);
    const amount = qty.mul(unit);
    const feeCalc = await this.fees.calculateForContext({
      appliesTo: 'INVOICE_ITEM',
      currencyCode: inv.currencyCode,
      baseAmount: amount,
    });
    const taxFromLines = feeCalc.totalTax;
    const feeFromLines = feeCalc.totalFee;
    return this.prisma.client.chargeItem.create({
      data: {
        referenceId: makeReferenceId('CHG'),
        invoiceId: inv.id,
        description: params.description,
        quantity: qty,
        unitAmount: unit,
        amount,
        taxAmount: taxFromLines,
        feeAmount: feeFromLines,
        type: params.type ?? 'PRODUCT',
      },
    });
  }

  async recalcTotals(invoiceId: string) {
    const inv = await this.prisma.client.invoice.findUnique({
      where: { id: invoiceId },
      include: { chargeItems: true },
    });
    if (!inv) throw new NotFoundException('Invoice not found');
    let subtotal = money(0);
    let taxTotal = money(0);
    let feeTotal = money(0);
    let discountTotal = money(0);
    for (const line of inv.chargeItems) {
      subtotal = subtotal.add(line.amount);
      taxTotal = taxTotal.add(line.taxAmount);
      feeTotal = feeTotal.add(line.feeAmount);
      if (line.type === 'DISCOUNT') {
        discountTotal = discountTotal.add(line.amount.abs());
      }
    }
    const total = subtotal.add(taxTotal).add(feeTotal);
    const amountDue = total.sub(inv.amountPaid);
    return this.prisma.client.invoice.update({
      where: { id: invoiceId },
      data: {
        subtotal,
        taxTotal,
        feeTotal,
        discountTotal,
        total,
        amountDue,
      },
      include: { chargeItems: true },
    });
  }

  async issueOpen(invoiceId: string, userId: string) {
    const inv = await this.prisma.client.invoice.findFirst({
      where: { id: invoiceId, userId },
    });
    if (!inv) throw new NotFoundException('Invoice not found');
    if (inv.status !== 'DRAFT') {
      throw new BadRequestException('Only draft invoices can be issued');
    }
    await this.recalcTotals(invoiceId);
    const dueAt = inv.dueAt ?? new Date(Date.now() + 14 * 24 * 60 * 60 * 1000);
    return this.prisma.client.invoice.update({
      where: { id: invoiceId },
      data: {
        status: 'OPEN',
        issuedAt: new Date(),
        dueAt,
      },
      include: { chargeItems: true },
    });
  }

  async voidInvoice(invoiceId: string, userId: string) {
    const inv = await this.prisma.client.invoice.findFirst({
      where: { id: invoiceId, userId },
    });
    if (!inv) throw new NotFoundException('Invoice not found');
    if (inv.status === 'PAID' || inv.status === 'PARTIALLY_PAID') {
      throw new BadRequestException('Paid invoice cannot be voided here');
    }
    return this.prisma.client.invoice.update({
      where: { id: invoiceId },
      data: { status: 'VOID', voidedAt: new Date() },
    });
  }

  async listForUser(userId: string, limit: number, offset: number) {
    const [data, total] = await Promise.all([
      this.prisma.client.invoice.findMany({
        where: { userId },
        orderBy: { createdAt: 'desc' },
        take: limit,
        skip: offset,
        include: { chargeItems: true },
      }),
      this.prisma.client.invoice.count({ where: { userId } }),
    ]);
    return { data, total };
  }

  async getForUser(referenceId: string, userId: string) {
    const inv = await this.prisma.client.invoice.findFirst({
      where: { referenceId, userId },
      include: { chargeItems: true },
    });
    if (!inv) throw new NotFoundException('Invoice not found');
    return inv;
  }

  async getForAdmin(referenceId: string) {
    const inv = await this.prisma.client.invoice.findFirst({
      where: { referenceId },
      include: {
        chargeItems: true,
        user: { select: { id: true, email: true, referenceId: true } },
      },
    });
    if (!inv) throw new NotFoundException('Invoice not found');
    return inv;
  }

  async markPaidFromPayment(
    tx: Prisma.TransactionClient,
    invoiceId: string,
    paidAmount: Prisma.Decimal | string,
  ) {
    const inv = await tx.invoice.findUnique({ where: { id: invoiceId } });
    if (!inv) throw new NotFoundException('Invoice not found');
    const paid =
      typeof paidAmount === 'string' ? money(paidAmount) : paidAmount;
    const newPaid = inv.amountPaid.add(paid);
    const total = inv.total;
    let status: InvoiceStatus = inv.status;
    if (newPaid.gte(total)) {
      status = 'PAID';
    } else if (newPaid.gt(0)) {
      status = 'PARTIALLY_PAID';
    }
    const amountDue = total.sub(newPaid);
    return tx.invoice.update({
      where: { id: invoiceId },
      data: {
        amountPaid: newPaid,
        amountDue,
        status,
        paidAt: status === 'PAID' ? new Date() : inv.paidAt,
      },
    });
  }
}
