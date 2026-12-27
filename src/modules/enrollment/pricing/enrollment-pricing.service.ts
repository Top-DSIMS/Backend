import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  LicenseCategory,
  ReferralInvitationStatus,
} from '../../../../prisma/generated/client';
import { PrismaService } from '../../../prisma/prisma.service';
import { applyDiscount, applyPricingFormula } from '../shared/enrollment.rules';

export type PriceQuote = {
  packageId: string;
  licenseCategory: LicenseCategory;
  basePrice: number;
  pricedAmount: number;
  promoCode?: string;
  referralCode?: string;
  discountTotal: number;
  lockedPrice: number;
  currencyCode: string;
};

@Injectable()
export class EnrollmentPricingService {
  constructor(private readonly prisma: PrismaService) {}

  listActiveRules(branchId?: string) {
    const now = new Date();
    return this.prisma.client.pricingRule.findMany({
      where: {
        isActive: true,
        effectiveFrom: { lte: now },
        OR: [{ effectiveUntil: null }, { effectiveUntil: { gte: now } }],
        ...(branchId ? { OR: [{ branchId }, { branchId: null }] } : {}),
      },
      orderBy: [{ version: 'desc' }, { effectiveFrom: 'desc' }],
    });
  }

  async quote(params: {
    packageId: string;
    licenseCategory?: LicenseCategory;
    promoCode?: string;
    referralCode?: string;
    inviteeUserId?: string;
  }): Promise<PriceQuote> {
    const pkg = await this.prisma.client.trainingPackage.findFirst({
      where: { id: params.packageId, isActive: true, deletedAt: null },
    });
    if (!pkg) throw new NotFoundException('Training package not found');

    const licenseCategory = params.licenseCategory ?? pkg.licenseCategory;
    if (pkg.licenseCategory !== licenseCategory) {
      throw new BadRequestException(
        'Package license category does not match requested category',
      );
    }

    const now = new Date();
    const rule = await this.prisma.client.pricingRule.findFirst({
      where: {
        isActive: true,
        effectiveFrom: { lte: now },
        AND: [
          {
            OR: [{ effectiveUntil: null }, { effectiveUntil: { gte: now } }],
          },
          pkg.branchId
            ? { OR: [{ branchId: pkg.branchId }, { branchId: null }] }
            : { branchId: null },
        ],
      },
      orderBy: [{ branchId: 'desc' }, { version: 'desc' }],
    });

    const pricedAmount = applyPricingFormula(
      Number(pkg.basePrice),
      rule?.formulaJson,
    );

    let remaining = pricedAmount;
    let discountTotal = 0;

    if (params.promoCode) {
      const promo = await this.resolvePromo(params.promoCode, licenseCategory);
      const applied = applyDiscount(
        remaining,
        promo.discountType,
        Number(promo.discountValue),
      );
      remaining = applied.discounted;
      discountTotal += applied.discountAmount;
    }

    if (params.referralCode) {
      const referral = await this.resolveReferral(
        params.referralCode,
        params.inviteeUserId,
      );
      const applied = applyDiscount(
        remaining,
        referral.discountType,
        Number(referral.discountValue),
      );
      remaining = applied.discounted;
      discountTotal += applied.discountAmount;
    }

    return {
      packageId: pkg.id,
      licenseCategory,
      basePrice: Number(pkg.basePrice),
      pricedAmount,
      promoCode: params.promoCode,
      referralCode: params.referralCode,
      discountTotal: Number(discountTotal.toFixed(4)),
      lockedPrice: Number(remaining.toFixed(4)),
      currencyCode: pkg.currencyCode,
    };
  }

  async resolvePromo(code: string, licenseCategory: LicenseCategory) {
    const promo = await this.prisma.client.promoCode.findUnique({
      where: { code: code.trim().toUpperCase() },
    });
    if (!promo || !promo.isActive) {
      throw new BadRequestException('Promo code is not valid');
    }
    const now = new Date();
    if (promo.validFrom > now) {
      throw new BadRequestException('Promo code is not yet valid');
    }
    if (promo.validUntil && promo.validUntil < now) {
      throw new BadRequestException('Promo code has expired');
    }
    if (promo.maxUses != null && promo.usedCount >= promo.maxUses) {
      throw new BadRequestException('Promo code usage limit reached');
    }
    if (
      promo.eligibleCategories.length > 0 &&
      !promo.eligibleCategories.includes(licenseCategory)
    ) {
      throw new BadRequestException(
        'Promo code is not eligible for this license category',
      );
    }
    return promo;
  }

  async resolveReferral(code: string, inviteeUserId?: string) {
    const referral = await this.prisma.client.referralInvitation.findUnique({
      where: { code: code.trim().toUpperCase() },
    });
    if (!referral || referral.status !== ReferralInvitationStatus.OPEN) {
      throw new BadRequestException('Referral code is not valid');
    }
    if (inviteeUserId && referral.inviterUserId === inviteeUserId) {
      throw new BadRequestException('You cannot redeem your own referral code');
    }
    return referral;
  }
}
