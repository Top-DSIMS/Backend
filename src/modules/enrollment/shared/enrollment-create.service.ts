import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  EnrollmentPaymentOption,
  EnrollmentStatus,
  LicenseCategory,
  ReferralInvitationStatus,
  RegistrationChannel,
} from '../../../../prisma/generated/client';
import { generateReferenceId } from '../../../utils/reference-id';
import { EnrollmentPricingService } from '../pricing/enrollment-pricing.service';
import {
  DEFAULT_REFERRAL_DISCOUNT_PERCENT,
  licenseClassForCategory,
} from './enrollment.constants';
import {
  assertEducationGrade,
  firstPaymentAmount,
  remainingPaymentAmount,
} from './enrollment.rules';
import { EnrollmentRepository } from './enrollment.repository';
import { OpsNotifyService } from '../../operations/ops-notify.service';
import { makeReferenceId } from '../../financial/common/reference-id.util';

@Injectable()
export class EnrollmentCreateService {
  constructor(
    private readonly enrollments: EnrollmentRepository,
    private readonly pricing: EnrollmentPricingService,
    private readonly notify?: OpsNotifyService,
  ) {}

  async createEnrollment(params: {
    actorUserId: string;
    traineeProfileId: string;
    traineeUserId: string;
    packageId: string;
    branchId?: string;
    licenseCategory: LicenseCategory;
    paymentOption: EnrollmentPaymentOption;
    channel: RegistrationChannel;
    promoCode?: string;
    referralCode?: string;
    highestGrade?: number | null;
  }) {
    const pkg = await this.enrollments.client.trainingPackage.findFirst({
      where: { id: params.packageId, isActive: true, deletedAt: null },
    });
    if (!pkg) throw new NotFoundException('Training package not found');
    if (pkg.licenseCategory !== params.licenseCategory) {
      throw new BadRequestException(
        'Training package does not match the selected license category',
      );
    }

    try {
      assertEducationGrade(params.licenseCategory, params.highestGrade);
    } catch (err) {
      throw new BadRequestException(
        err instanceof Error ? err.message : 'Education requirement not met',
      );
    }

    const activeEnrollment = await this.enrollments.client.enrollment.findFirst(
      {
        where: {
          traineeProfileId: params.traineeProfileId,
          deletedAt: null,
          status: {
            in: [
              EnrollmentStatus.REGISTERED,
              EnrollmentStatus.WAITING_FOR_CLASS,
              EnrollmentStatus.ENROLLED,
              EnrollmentStatus.IN_TRAINING,
            ],
          },
        },
      },
    );
    if (activeEnrollment) {
      throw new BadRequestException('Student already has an active enrollment');
    }

    const branchId = params.branchId ?? pkg.branchId ?? undefined;
    if (branchId) {
      const branch = await this.enrollments.client.branch.findFirst({
        where: { id: branchId, isActive: true, deletedAt: null },
      });
      if (!branch) throw new BadRequestException('Invalid branch');
    }

    const quote = await this.pricing.quote({
      packageId: pkg.id,
      licenseCategory: params.licenseCategory,
      promoCode: params.promoCode,
      referralCode: params.referralCode,
      inviteeUserId: params.traineeUserId,
    });

    const referenceId = await generateReferenceId(
      this.enrollments.client,
      'enrollment',
      'ENR',
    );

    const enrollment = await this.enrollments.client.enrollment.create({
      data: {
        referenceId,
        traineeProfileId: params.traineeProfileId,
        packageId: pkg.id,
        branchId,
        licenseClass: licenseClassForCategory(params.licenseCategory),
        licenseCategory: params.licenseCategory,
        paymentOption: params.paymentOption,
        lockedPrice: quote.lockedPrice,
        discountTotal: quote.discountTotal,
        registrationChannel: params.channel,
        status: EnrollmentStatus.REGISTERED,
        createdById: params.actorUserId,
      },
    });

    await this.enrollments.recordStatusChange({
      enrollmentId: enrollment.id,
      fromStatus: null,
      toStatus: EnrollmentStatus.REGISTERED,
      actorUserId: params.actorUserId,
      reason: 'Enrollment created',
    });

    if (params.promoCode) {
      const promo = await this.pricing.resolvePromo(
        params.promoCode,
        params.licenseCategory,
      );
      await this.enrollments.client.promoRedemption.create({
        data: {
          promoCodeId: promo.id,
          enrollmentId: enrollment.id,
          userId: params.traineeUserId,
        },
      });
      await this.enrollments.client.promoCode.update({
        where: { id: promo.id },
        data: { usedCount: { increment: 1 } },
      });
    }

    if (params.paymentOption === EnrollmentPaymentOption.INSTALLMENT) {
      await this.createInstallmentPlan(
        enrollment.id,
        Number(enrollment.lockedPrice),
      );
    } else {
      await this.createInstallmentPlan(
        enrollment.id,
        Number(enrollment.lockedPrice),
        true,
      );
    }

    if (params.referralCode) {
      const referral = await this.pricing.resolveReferral(
        params.referralCode,
        params.traineeUserId,
      );
      await this.enrollments.client.referralInvitation.update({
        where: { id: referral.id },
        data: {
          inviteeEnrollmentId: enrollment.id,
          status: ReferralInvitationStatus.REDEEMED,
          redeemedAt: new Date(),
        },
      });
      await this.applyInviterReferralReward(
        referral.inviterUserId,
        referral.id,
      );
    }

    return this.enrollments.findEnrollmentById(enrollment.id);
  }

  private async createInstallmentPlan(
    enrollmentId: string,
    lockedPrice: number,
    fullPayment = false,
  ) {
    const referenceId = await generateReferenceId(
      this.enrollments.client,
      'installmentPlan',
      'INP',
    );
    const first = fullPayment
      ? lockedPrice
      : firstPaymentAmount(lockedPrice, EnrollmentPaymentOption.INSTALLMENT);
    const second = fullPayment
      ? 0
      : remainingPaymentAmount(
          lockedPrice,
          EnrollmentPaymentOption.INSTALLMENT,
          first,
        );
    const now = new Date();
    await this.enrollments.client.installmentPlan.create({
      data: {
        referenceId,
        enrollmentId,
        scheduleJson: {
          option: fullPayment ? 'FULL' : 'INSTALLMENT',
          first,
          second,
        },
        dues: {
          create: [
            {
              sequence: 1,
              dueDate: new Date(now.getTime() + 14 * 24 * 60 * 60 * 1000),
              amount: first,
              status: 'DUE',
            },
            ...(second > 0
              ? [
                  {
                    sequence: 2,
                    dueDate: new Date(now.getTime() + 45 * 24 * 60 * 60 * 1000),
                    amount: second,
                    status: 'UPCOMING' as const,
                  },
                ]
              : []),
          ],
        },
      },
    });
  }

  private async applyInviterReferralReward(
    inviterUserId: string,
    referralId: string,
  ) {
    const inviterEnrollment =
      await this.enrollments.client.enrollment.findFirst({
        where: {
          deletedAt: null,
          traineeProfile: { userId: inviterUserId },
          status: { not: EnrollmentStatus.CANCELLED },
        },
        orderBy: { createdAt: 'desc' },
      });
    if (!inviterEnrollment) return;

    const paidInvoices = await this.enrollments.client.invoice.findMany({
      where: {
        relatedEntityType: 'Enrollment',
        relatedEntityId: inviterEnrollment.id,
        status: { in: ['PAID', 'PARTIALLY_PAID'] },
      },
    });
    const paid = paidInvoices.reduce(
      (sum, inv) => sum + Number(inv.amountPaid),
      0,
    );
    if (paid + 1e-9 < Number(inviterEnrollment.lockedPrice)) {
      return;
    }

    const reward = Number(
      (
        (Number(inviterEnrollment.lockedPrice) *
          DEFAULT_REFERRAL_DISCOUNT_PERCENT) /
        100
      ).toFixed(4),
    );
    if (reward <= 0) return;

    const openInvoice = await this.enrollments.client.invoice.findFirst({
      where: {
        userId: inviterUserId,
        relatedEntityType: 'Enrollment',
        relatedEntityId: inviterEnrollment.id,
        status: { in: ['OPEN', 'PARTIALLY_PAID'] },
      },
      orderBy: { createdAt: 'desc' },
    });

    if (openInvoice) {
      const nextDue = Math.max(0, Number(openInvoice.amountDue) - reward);
      const nextTotal = Math.max(
        Number(openInvoice.amountPaid),
        Number(openInvoice.total) - reward,
      );
      await this.enrollments.client.invoice.update({
        where: { id: openInvoice.id },
        data: {
          total: nextTotal,
          amountDue: nextDue,
          status: nextDue <= 0 ? 'PAID' : openInvoice.status,
          paidAt: nextDue <= 0 ? new Date() : openInvoice.paidAt,
        },
      });
    } else {
      const paidInvoice = paidInvoices.find(
        (invoice) => Number(invoice.amountPaid) > 0,
      );
      const paidTxn = paidInvoice
        ? await this.enrollments.client.financialTransaction.findFirst({
            where: {
              invoiceId: paidInvoice.id,
              status: { in: ['SUCCESS', 'PARTIALLY_REFUNDED'] },
            },
            orderBy: { createdAt: 'desc' },
          })
        : null;
      if (paidInvoice && paidTxn) {
        const refundAmount = Math.min(reward, Number(paidTxn.amount));
        await this.enrollments.client.refundRecord.create({
          data: {
            referenceId: makeReferenceId('RFD'),
            transactionId: paidTxn.id,
            amount: refundAmount,
            currencyCode: paidTxn.currencyCode,
            status: 'COMPLETED',
            reason: 'Referral discount after inviter fully paid',
            processedAt: new Date(),
            metadata: { referralId },
          },
        });
        await this.enrollments.client.invoice.update({
          where: { id: paidInvoice.id },
          data: {
            amountRefunded:
              Number(paidInvoice.amountRefunded ?? 0) + refundAmount,
            amountPaid: Math.max(
              0,
              Number(paidInvoice.amountPaid) - refundAmount,
            ),
            amountDue: 0,
          },
        });
      }
    }

    await this.enrollments.client.enrollment.update({
      where: { id: inviterEnrollment.id },
      data: {
        discountTotal: Number(inviterEnrollment.discountTotal) + reward,
        lockedPrice: Math.max(
          0,
          Number(inviterEnrollment.lockedPrice) - reward,
        ),
      },
    });

    await this.notify?.notifyUser(
      inviterUserId,
      'Referral discount applied',
      `A student you invited enrolled. A referral discount of ${reward} was applied to your enrollment.`,
      'ENROLLMENT',
      referralId,
    );
  }
}
