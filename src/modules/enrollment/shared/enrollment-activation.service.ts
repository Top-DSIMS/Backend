import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  DocumentVerificationStatus,
  EnrollmentPaymentOption,
  EnrollmentStatus,
  InvoiceStatus,
} from '../../../../prisma/generated/client';
import { PrismaService } from '../../../prisma/prisma.service';
import { ENROLLMENT_RELATED_ENTITY } from './enrollment.constants';
import { assertEducationGrade, firstPaymentAmount } from './enrollment.rules';
import { EnrollmentRepository } from './enrollment.repository';
import { OpsNotifyService } from '../../operations/ops-notify.service';

@Injectable()
export class EnrollmentActivationService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly enrollments: EnrollmentRepository,
    private readonly notify?: OpsNotifyService,
  ) {}

  async getPaidAmount(enrollmentId: string): Promise<number> {
    const invoices = await this.prisma.client.invoice.findMany({
      where: {
        relatedEntityType: ENROLLMENT_RELATED_ENTITY,
        relatedEntityId: enrollmentId,
        status: {
          in: [InvoiceStatus.PAID, InvoiceStatus.PARTIALLY_PAID],
        },
      },
    });
    return invoices.reduce((sum, inv) => sum + Number(inv.amountPaid), 0);
  }

  async requiredFirstPayment(enrollmentId: string): Promise<number> {
    const enrollment = await this.enrollments.findEnrollmentById(enrollmentId);
    if (!enrollment) throw new NotFoundException('Enrollment not found');
    const locked = Number(enrollment.lockedPrice);
    return firstPaymentAmount(locked, enrollment.paymentOption);
  }

  async isFullyPaid(enrollmentId: string): Promise<boolean> {
    const enrollment = await this.enrollments.findEnrollmentById(enrollmentId);
    if (!enrollment) throw new NotFoundException('Enrollment not found');
    const paid = await this.getPaidAmount(enrollmentId);
    return paid + 1e-9 >= Number(enrollment.lockedPrice);
  }

  /**
   * Requirements still missing before a registered student can be activated, in
   * the order the registrar has to resolve them. Empty means eligible.
   */
  async activationBlockers(
    enrollment: NonNullable<
      Awaited<ReturnType<EnrollmentRepository['findEnrollmentById']>>
    >,
  ): Promise<string[]> {
    const blockers: string[] = [];
    if (enrollment.documentsStatus !== DocumentVerificationStatus.APPROVED) {
      blockers.push(
        'All required enrollment documents must be approved before class wait',
      );
    }
    try {
      assertEducationGrade(
        enrollment.licenseCategory,
        enrollment.traineeProfile.highestGrade,
      );
    } catch (err) {
      blockers.push(
        err instanceof Error ? err.message : 'Education requirement not met',
      );
    }
    const required = firstPaymentAmount(
      Number(enrollment.lockedPrice),
      enrollment.paymentOption,
    );
    const paid = await this.getPaidAmount(enrollment.id);
    if (paid + 1e-9 < required) {
      blockers.push(
        `First payment not met. Required ${required.toFixed(2)}, paid ${paid.toFixed(2)}`,
      );
    }
    return blockers;
  }

  async tryActivate(enrollmentId: string, actorUserId?: string) {
    const enrollment = await this.enrollments.findEnrollmentById(enrollmentId);
    if (!enrollment) throw new NotFoundException('Enrollment not found');
    if (enrollment.status === EnrollmentStatus.WAITING_FOR_CLASS) {
      return enrollment;
    }
    if (enrollment.status !== EnrollmentStatus.REGISTERED) {
      throw new BadRequestException(
        `Cannot move enrollment in status ${enrollment.status} to waiting for class`,
      );
    }
    const [blocker] = await this.activationBlockers(enrollment);
    if (blocker) throw new BadRequestException(blocker);

    const updated = await this.prisma.client.enrollment.update({
      where: { id: enrollmentId },
      data: {
        status: EnrollmentStatus.WAITING_FOR_CLASS,
        activatedAt: new Date(),
      },
      include: {
        package: true,
        documents: true,
        traineeProfile: true,
      },
    });

    await this.enrollments.recordStatusChange({
      enrollmentId,
      fromStatus: EnrollmentStatus.REGISTERED,
      toStatus: EnrollmentStatus.WAITING_FOR_CLASS,
      actorUserId,
      reason:
        enrollment.paymentOption === EnrollmentPaymentOption.INSTALLMENT
          ? 'Documents approved and 50% registration payment received'
          : 'Documents approved and full registration payment received',
    });

    await this.notify?.notifyUser(
      enrollment.traineeProfile.userId,
      'Waiting for class formation',
      `Enrollment ${enrollment.referenceId} is complete. You are waiting for class formation.`,
      'ENROLLMENT',
      enrollmentId,
      actorUserId,
    );

    return updated;
  }

  async tryActivateQuietly(enrollmentId: string, actorUserId?: string) {
    try {
      return await this.tryActivate(enrollmentId, actorUserId);
    } catch {
      return this.enrollments.findEnrollmentById(enrollmentId);
    }
  }

  async activateAfterInvoicePaid(invoiceId: string, actorUserId?: string) {
    const invoice = await this.prisma.client.invoice.findUnique({
      where: { id: invoiceId },
      select: { relatedEntityType: true, relatedEntityId: true },
    });
    if (
      invoice?.relatedEntityType === ENROLLMENT_RELATED_ENTITY &&
      invoice.relatedEntityId
    ) {
      return this.tryActivateQuietly(invoice.relatedEntityId, actorUserId);
    }
    return null;
  }
}
