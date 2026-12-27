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
import { licenseClassForCategory } from './enrollment.constants';
import { assertEducationGrade } from './enrollment.rules';
import { EnrollmentRepository } from './enrollment.repository';

@Injectable()
export class EnrollmentCreateService {
  constructor(
    private readonly enrollments: EnrollmentRepository,
    private readonly pricing: EnrollmentPricingService,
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

    if (params.highestGrade != null) {
      try {
        assertEducationGrade(params.licenseCategory, params.highestGrade);
      } catch (err) {
        throw new BadRequestException(
          err instanceof Error ? err.message : 'Education requirement not met',
        );
      }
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
    }

    return this.enrollments.findEnrollmentById(enrollment.id);
  }
}
