import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  EnrollmentStatus,
  InvoiceStatus,
} from '../../../../prisma/generated/client';
import { PrismaService } from '../../../prisma/prisma.service';
import { EnrollmentPaymentService } from '../../enrollment/payments/enrollment-payment.service';
import { EnrollmentActivationService } from '../../enrollment/shared/enrollment-activation.service';
import { ENROLLMENT_RELATED_ENTITY } from '../../enrollment/shared/enrollment.constants';
import { EnrollmentRepository } from '../../enrollment/shared/enrollment.repository';
import { firstPaymentAmount } from '../../enrollment/shared/enrollment.rules';
import {
  ListEnrollmentPaymentsQueryDto,
  RecordEnrollmentPaymentDto,
} from './dto/enrollment-payment-status.dto';
import { SchoolFinanceService } from './school-finance.service';

type PaymentStatus = 'Paid' | 'Partially Paid' | 'Unpaid';

/** Cents, so that sums of money compare exactly. */
const cents = (value: unknown) => Math.round(Number(value) * 100);

@Injectable()
export class EnrollmentPaymentStatusService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly enrollments: EnrollmentRepository,
    private readonly activation: EnrollmentActivationService,
    private readonly payments: EnrollmentPaymentService,
    private readonly finance: SchoolFinanceService,
  ) {}

  async getStatus(enrollmentId: string) {
    const enrollment = await this.enrollments.findEnrollmentById(enrollmentId);
    if (!enrollment) throw new NotFoundException('Enrollment not found');

    const invoices = await this.prisma.client.invoice.findMany({
      where: {
        relatedEntityType: ENROLLMENT_RELATED_ENTITY,
        relatedEntityId: enrollmentId,
        status: { notIn: [InvoiceStatus.VOID, InvoiceStatus.DRAFT] },
      },
      select: {
        id: true,
        referenceId: true,
        status: true,
        total: true,
        amountPaid: true,
        amountDue: true,
        dueAt: true,
        paidAt: true,
        transactions: {
          select: {
            referenceId: true,
            amount: true,
            paymentMethod: true,
            status: true,
            externalRef: true,
            paidAt: true,
          },
          orderBy: { createdAt: 'desc' },
        },
      },
      orderBy: { createdAt: 'asc' },
    });

    const registered = enrollment.status === EnrollmentStatus.REGISTERED;
    const blockers = registered
      ? await this.activation.activationBlockers(enrollment)
      : [];
    return {
      enrollmentId: enrollment.id,
      referenceId: enrollment.referenceId,
      enrollmentStatus: enrollment.status,
      student: {
        userId: enrollment.traineeProfile.userId,
        traineeProfileId: enrollment.traineeProfileId,
        name: enrollment.traineeProfile.user.name,
      },
      ...this.summarize(enrollment, invoices),
      currencyCode: enrollment.package.currencyCode,
      activation: {
        activated: !registered && enrollment.activatedAt != null,
        eligible: registered && blockers.length === 0,
        blockers,
      },
      invoices,
    };
  }

  /**
   * Records money already received at the desk. Uses the ledger's own manual
   * payment, which refuses overpayment and then activates the student when the
   * documents, education and payment requirements are all met.
   */
  async record(
    enrollmentId: string,
    dto: RecordEnrollmentPaymentDto,
    actor: { id: string; email: string },
  ) {
    if (dto.method !== 'CASH' && !dto.externalRef?.trim()) {
      throw new BadRequestException(
        'The bank or mobile money reference is required',
      );
    }
    const invoice = await this.payments.ensurePayableInvoice(
      actor.id,
      actor.email,
      enrollmentId,
      true,
    );
    if (invoice.status === InvoiceStatus.PAID) {
      throw new BadRequestException('Nothing is due for this enrollment yet');
    }
    const payment = await this.finance.recordManualPayment(
      {
        invoiceReferenceId: invoice.referenceId,
        amount: dto.amount,
        method: dto.method,
        externalRef: dto.externalRef?.trim(),
      },
      actor.id,
    );
    return {
      payment: {
        id: payment.id,
        referenceId: payment.referenceId,
        amount: payment.amount,
        currencyCode: payment.currencyCode,
        paymentMethod: payment.paymentMethod,
        status: payment.status,
        paidAt: payment.paidAt,
      },
      paymentStatus: await this.getStatus(enrollmentId),
    };
  }

  async list(query: ListEnrollmentPaymentsQueryDto) {
    const limit = Math.min(query.limit ?? 20, 100);
    const offset = query.offset ?? 0;
    const [rows, total] = await this.enrollments.findEnrollments({
      status: query.status,
      limit,
      offset,
    });
    const invoices = await this.prisma.client.invoice.findMany({
      where: {
        relatedEntityType: ENROLLMENT_RELATED_ENTITY,
        relatedEntityId: { in: rows.map((row) => row.id) },
      },
      select: { relatedEntityId: true, status: true, amountPaid: true },
    });
    return {
      data: rows.map((row) => ({
        enrollmentId: row.id,
        referenceId: row.referenceId,
        enrollmentStatus: row.status,
        documentsStatus: row.documentsStatus,
        student: {
          userId: row.traineeProfile.userId,
          traineeProfileId: row.traineeProfileId,
          name: row.traineeProfile.user.name,
        },
        ...this.summarize(
          row,
          invoices.filter((invoice) => invoice.relatedEntityId === row.id),
        ),
        currencyCode: row.package.currencyCode,
      })),
      total,
      limit,
      offset,
    };
  }

  /** Measured against the agreed price, not only against what was invoiced. */
  private summarize(
    enrollment: {
      lockedPrice: unknown;
      paymentOption: Parameters<typeof firstPaymentAmount>[1];
    },
    invoices: Array<{ status: InvoiceStatus; amountPaid: unknown }>,
  ) {
    const price = cents(enrollment.lockedPrice);
    const paid = invoices
      .filter(
        (i) =>
          i.status === InvoiceStatus.PAID ||
          i.status === InvoiceStatus.PARTIALLY_PAID,
      )
      .reduce((sum, i) => sum + cents(i.amountPaid), 0);
    const first = cents(
      firstPaymentAmount(
        Number(enrollment.lockedPrice),
        enrollment.paymentOption,
      ),
    );
    const paymentStatus: PaymentStatus =
      paid >= price ? 'Paid' : paid > 0 ? 'Partially Paid' : 'Unpaid';
    return {
      paymentOption: enrollment.paymentOption,
      paymentStatus,
      totalPrice: price / 100,
      amountPaid: paid / 100,
      outstanding: Math.max(0, price - paid) / 100,
      firstPaymentRequired: first / 100,
      firstPaymentMet: paid >= first,
    };
  }
}
