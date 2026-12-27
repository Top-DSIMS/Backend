import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  EnrollmentPaymentOption,
  EnrollmentStatus,
  InvoiceStatus,
} from '../../../../prisma/generated/client';
import { InvoiceService } from '../../financial/invoice/invoice.service';
import { FinancialTransactionService } from '../../financial/financial-transaction/financial-transaction.service';
import { EnrollmentActivationService } from '../shared/enrollment-activation.service';
import { ENROLLMENT_RELATED_ENTITY } from '../shared/enrollment.constants';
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

    if (dto.markPaid) {
      if (!canMarkPaid) {
        throw new ForbiddenException('Only registrars can mark payment paid');
      }
      await this.markInvoicePaid(invoice.id, invoice.total);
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

    if (dto.markPaid) {
      if (!canMarkPaid) {
        throw new ForbiddenException('Only registrars can mark payment paid');
      }
      await this.markInvoicePaid(invoice.id, invoice.total);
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

    let invoice = await this.enrollments.client.invoice.findFirst({
      where: {
        relatedEntityType: ENROLLMENT_RELATED_ENTITY,
        relatedEntityId: enrollment.id,
        userId: enrollment.traineeProfile.userId,
        status: InvoiceStatus.OPEN,
      },
      orderBy: { createdAt: 'desc' },
    });

    if (!invoice) {
      const paid = await this.activation.getPaidAmount(enrollmentId);
      const firstDue = firstPaymentAmount(
        Number(enrollment.lockedPrice),
        enrollment.paymentOption,
      );
      const created =
        enrollment.paymentOption === EnrollmentPaymentOption.INSTALLMENT &&
        enrollment.theoryCompletedAt &&
        paid + 1e-9 >= firstDue
          ? await this.createRemainingInvoice(
              actorUserId,
              enrollmentId,
              {},
              false,
            )
          : await this.createFirstInvoice(
              actorUserId,
              actorEmail,
              enrollmentId,
              {},
              false,
            );
      invoice = created;
    }

    return this.transactions.createInvoiceCheckoutSession({
      userId: enrollment.traineeProfile.userId,
      userEmail: enrollment.traineeProfile.user.email ?? actorEmail,
      invoiceReferenceId: invoice.referenceId,
      returnUrl: dto.returnUrl,
    });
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

  private async markInvoicePaid(invoiceId: string, total: unknown) {
    await this.enrollments.client.invoice.update({
      where: { id: invoiceId },
      data: {
        status: InvoiceStatus.PAID,
        amountPaid: total as never,
        amountDue: 0,
        paidAt: new Date(),
      },
    });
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
