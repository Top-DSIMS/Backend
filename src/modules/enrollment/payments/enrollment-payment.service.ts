import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { randomUUID } from 'crypto';
import {
  EnrollmentPaymentOption,
  EnrollmentStatus,
  FinancialPaymentMethod,
  FinancialTransactionIntent,
  FinancialTransactionStatus,
  InvoiceStatus,
} from '../../../../prisma/generated/client';
import { InvoiceService } from '../../financial/invoice/invoice.service';
import { FinancialTransactionService } from '../../financial/financial-transaction/financial-transaction.service';
import { claimInvoiceForPayment } from '../../financial/common/claim-invoice.util';
import { makeReferenceId } from '../../financial/common/reference-id.util';
import { EnrollmentActivationService } from '../shared/enrollment-activation.service';
import { ENROLLMENT_RELATED_ENTITY } from '../shared/enrollment.constants';
import { OpsNotifyService } from '../../operations/ops-notify.service';
import {
  firstPaymentAmount,
  remainingPaymentAmount,
} from '../shared/enrollment.rules';
import { EnrollmentRepository } from '../shared/enrollment.repository';
import { CreateEnrollmentCheckoutDto } from './dto/create-enrollment-checkout.dto';
import { CreateEnrollmentInvoiceDto } from './dto/create-enrollment-invoice.dto';

@Injectable()
export class EnrollmentPaymentService {
  constructor(
    private readonly enrollments: EnrollmentRepository,
    private readonly invoices: InvoiceService,
    private readonly transactions: FinancialTransactionService,
    private readonly activation: EnrollmentActivationService,
    private readonly notify?: OpsNotifyService,
  ) {}

  async createFirstInvoice(
    actorUserId: string,
    actorEmail: string,
    enrollmentId: string,
    dto: CreateEnrollmentInvoiceDto,
    canMarkPaid: boolean,
  ) {
    const enrollment = await this.requireEnrollmentAccess(
      actorUserId,
      enrollmentId,
      canMarkPaid,
    );
    if (enrollment.status === EnrollmentStatus.CANCELLED) {
      throw new BadRequestException('Cannot invoice a cancelled enrollment');
    }

    const existingFirst = await this.enrollments.client.invoice.findFirst({
      where: {
        relatedEntityType: ENROLLMENT_RELATED_ENTITY,
        relatedEntityId: enrollment.id,
        status: {
          in: [
            InvoiceStatus.OPEN,
            InvoiceStatus.PARTIALLY_PAID,
            InvoiceStatus.PAID,
          ],
        },
      },
      orderBy: { createdAt: 'asc' },
    });
    if (existingFirst) {
      if (dto.markPaid) {
        if (!canMarkPaid) {
          throw new ForbiddenException('Only registrars can mark payment paid');
        }
        if (existingFirst.status !== InvoiceStatus.PAID) {
          await this.markInvoicePaid(
            existingFirst.id,
            existingFirst.amountDue,
            actorUserId,
          );
          await this.activation.tryActivateQuietly(enrollmentId, actorUserId);
        }
      }
      return this.enrollments.client.invoice.findUniqueOrThrow({
        where: { id: existingFirst.id },
        include: { chargeItems: true },
      });
    }

    const amount = firstPaymentAmount(
      Number(enrollment.lockedPrice),
      enrollment.paymentOption,
    );
    const invoice = await this.issueEnrollmentInvoice({
      userId: enrollment.traineeProfile.userId,
      currencyCode: enrollment.package.currencyCode,
      enrollmentId: enrollment.id,
      description:
        enrollment.paymentOption === EnrollmentPaymentOption.INSTALLMENT
          ? `Enrollment 50% registration payment (${enrollment.referenceId})`
          : `Enrollment full payment (${enrollment.referenceId})`,
      amount,
    });

    await this.enrollments.client.installmentDue?.updateMany({
      where: {
        installmentPlan: { enrollmentId: enrollment.id },
        sequence: 1,
      },
      data: { invoiceId: invoice.id, status: 'DUE' },
    });

    if (dto.markPaid) {
      if (!canMarkPaid) {
        throw new ForbiddenException('Only registrars can mark payment paid');
      }
      await this.markInvoicePaid(invoice.id, invoice.total, actorUserId);
      await this.activation.tryActivateQuietly(enrollmentId, actorUserId);
    }

    return this.enrollments.client.invoice.findUniqueOrThrow({
      where: { id: invoice.id },
      include: { chargeItems: true },
    });
  }

  async createRemainingInvoice(
    actorUserId: string,
    enrollmentId: string,
    dto: CreateEnrollmentInvoiceDto,
    canMarkPaid: boolean,
  ) {
    const enrollment = await this.requireEnrollmentAccess(
      actorUserId,
      enrollmentId,
      canMarkPaid,
    );
    if (enrollment.paymentOption !== EnrollmentPaymentOption.INSTALLMENT) {
      throw new BadRequestException(
        'Remaining invoice applies only to installment enrollments',
      );
    }
    if (!enrollment.theoryCompletedAt) {
      throw new BadRequestException(
        'Remaining 50% can be invoiced only after theory is completed',
      );
    }

    const existingRemaining = await this.enrollments.client.invoice.findFirst({
      where: {
        relatedEntityType: ENROLLMENT_RELATED_ENTITY,
        relatedEntityId: enrollment.id,
        status: {
          in: [
            InvoiceStatus.OPEN,
            InvoiceStatus.PARTIALLY_PAID,
            InvoiceStatus.PAID,
          ],
        },
        chargeItems: {
          some: { description: { contains: 'remaining 50%' } },
        },
      },
    });
    if (existingRemaining) {
      if (dto.markPaid) {
        if (!canMarkPaid) {
          throw new ForbiddenException('Only registrars can mark payment paid');
        }
        if (existingRemaining.status !== InvoiceStatus.PAID) {
          await this.markInvoicePaid(
            existingRemaining.id,
            existingRemaining.amountDue,
            actorUserId,
          );
        }
      }
      return this.enrollments.client.invoice.findUniqueOrThrow({
        where: { id: existingRemaining.id },
        include: { chargeItems: true },
      });
    }

    const paid = await this.activation.getPaidAmount(enrollmentId);
    const remaining = remainingPaymentAmount(
      Number(enrollment.lockedPrice),
      enrollment.paymentOption,
      paid,
    );
    if (remaining <= 0) {
      throw new BadRequestException('Enrollment is already fully paid');
    }

    const invoice = await this.issueEnrollmentInvoice({
      userId: enrollment.traineeProfile.userId,
      currencyCode: enrollment.package.currencyCode,
      enrollmentId: enrollment.id,
      description: `Enrollment remaining 50% payment (${enrollment.referenceId})`,
      amount: remaining,
    });

    await this.enrollments.client.installmentDue?.updateMany({
      where: {
        installmentPlan: { enrollmentId: enrollment.id },
        sequence: 2,
      },
      data: {
        invoiceId: invoice.id,
        dueDate: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000),
        status: 'DUE',
      },
    });

    if (dto.markPaid) {
      if (!canMarkPaid) {
        throw new ForbiddenException('Only registrars can mark payment paid');
      }
      await this.markInvoicePaid(invoice.id, invoice.total, actorUserId);
    }

    return this.enrollments.client.invoice.findUniqueOrThrow({
      where: { id: invoice.id },
      include: { chargeItems: true },
    });
  }

  async checkout(
    actorUserId: string,
    actorEmail: string,
    enrollmentId: string,
    dto: CreateEnrollmentCheckoutDto,
  ) {
    const enrollment = await this.requireEnrollmentAccess(
      actorUserId,
      enrollmentId,
      false,
    );

    const invoice = await this.ensurePayableInvoice(
      actorUserId,
      actorEmail,
      enrollmentId,
      false,
    );

    return this.transactions.createInvoiceCheckoutSession({
      userId: enrollment.traineeProfile.userId,
      userEmail: enrollment.traineeProfile.user.email ?? actorEmail,
      invoiceReferenceId: invoice.referenceId,
      returnUrl: dto.returnUrl,
    });
  }

  /**
   * The invoice the next payment belongs to: the open one, else the first or
   * remaining invoice that the payment plan allows to be issued now.
   */
  async ensurePayableInvoice(
    actorUserId: string,
    actorEmail: string,
    enrollmentId: string,
    canManage: boolean,
  ) {
    const enrollment = await this.requireEnrollmentAccess(
      actorUserId,
      enrollmentId,
      canManage,
    );
    const open = await this.enrollments.client.invoice.findFirst({
      where: {
        relatedEntityType: ENROLLMENT_RELATED_ENTITY,
        relatedEntityId: enrollment.id,
        userId: enrollment.traineeProfile.userId,
        status: { in: [InvoiceStatus.OPEN, InvoiceStatus.PARTIALLY_PAID] },
      },
      orderBy: { createdAt: 'desc' },
    });
    if (open) return open;

    const paid = await this.activation.getPaidAmount(enrollmentId);
    const firstDue = firstPaymentAmount(
      Number(enrollment.lockedPrice),
      enrollment.paymentOption,
    );
    const remainingIsDue =
      enrollment.paymentOption === EnrollmentPaymentOption.INSTALLMENT &&
      enrollment.theoryCompletedAt &&
      paid + 1e-9 >= firstDue;
    return remainingIsDue
      ? this.createRemainingInvoice(actorUserId, enrollmentId, {}, canManage)
      : this.createFirstInvoice(
          actorUserId,
          actorEmail,
          enrollmentId,
          {},
          canManage,
        );
  }

  private async issueEnrollmentInvoice(params: {
    userId: string;
    currencyCode: string;
    enrollmentId: string;
    description: string;
    amount: number;
  }) {
    const invoice = await this.invoices.createDraft({
      userId: params.userId,
      currencyCode: params.currencyCode,
      relatedEntityType: ENROLLMENT_RELATED_ENTITY,
      relatedEntityId: params.enrollmentId,
      dueAt: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000),
    });
    await this.invoices.addChargeItem({
      invoiceId: invoice.id,
      userId: params.userId,
      description: params.description,
      quantity: '1',
      unitAmount: params.amount.toFixed(4),
      type: 'SERVICE',
    });
    return this.invoices.issueOpen(invoice.id, params.userId);
  }

  private async markInvoicePaid(
    invoiceId: string,
    total: unknown,
    actorUserId: string,
  ) {
    const invoice = await this.enrollments.client.invoice.findUniqueOrThrow({
      where: { id: invoiceId },
    });
    const amount = Number(total);
    const tx = await this.enrollments.client.$transaction(async (db) => {
      await claimInvoiceForPayment(db, invoice.id, amount);
      const created = await db.financialTransaction.create({
        data: {
          referenceId: makeReferenceId('TXN'),
          userId: invoice.userId,
          invoiceId: invoice.id,
          currencyCode: invoice.currencyCode,
          amount,
          netAmount: amount,
          paymentMethod: FinancialPaymentMethod.MANUAL,
          status: FinancialTransactionStatus.SUCCESS,
          intent: FinancialTransactionIntent.PAY_INVOICE,
          idempotencyKey: randomUUID(),
          paidAt: new Date(),
          settlementEntityType: 'INVOICE',
          settlementEntityId: invoice.id,
          metadata: { recordedBy: actorUserId, method: 'CASH' },
        },
      });
      await this.invoices.markPaidFromPayment(
        db,
        invoice.id,
        amount.toFixed(4),
      );
      await db.installmentDue.updateMany({
        where: { invoiceId: invoice.id },
        data: { status: 'PAID', paidAt: new Date() },
      });
      return created;
    });

    await this.notify?.notifyUser(
      invoice.userId,
      'Payment recorded',
      `A cash payment of ${amount} ${invoice.currencyCode} was recorded for invoice ${invoice.referenceId}.`,
      'PAYMENT',
      tx.id,
      actorUserId,
    );
  }

  private async requireEnrollmentAccess(
    actorUserId: string,
    enrollmentId: string,
    canManage: boolean,
  ) {
    const enrollment = await this.enrollments.findEnrollmentById(enrollmentId);
    if (!enrollment) throw new NotFoundException('Enrollment not found');
    const isOwner = enrollment.traineeProfile.userId === actorUserId;
    if (!isOwner && !canManage) {
      throw new ForbiddenException('Not allowed to pay for this enrollment');
    }
    return enrollment;
  }
}
