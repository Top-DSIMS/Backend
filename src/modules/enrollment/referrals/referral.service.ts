import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  PromoDiscountType,
  ReferralInvitationStatus,
} from '../../../../prisma/generated/client';
import { PrismaService } from '../../../prisma/prisma.service';
import { generateReferenceId } from '../../../utils/reference-id';
import { DEFAULT_REFERRAL_DISCOUNT_PERCENT } from '../shared/enrollment.constants';
import { CreateReferralDto } from './dto/create-referral.dto';

@Injectable()
export class ReferralService {
  constructor(private readonly prisma: PrismaService) {}

  async create(inviterUserId: string, dto: CreateReferralDto) {
    const profile = await this.prisma.client.traineeProfile.findUnique({
      where: { userId: inviterUserId },
    });
    if (!profile) {
      throw new NotFoundException('Trainee profile is required to invite');
    }

    const code = (dto.code ?? this.randomCode()).trim().toUpperCase();
    const existing = await this.prisma.client.referralInvitation.findUnique({
      where: { code },
    });
    if (existing) throw new ConflictException('Referral code already exists');

    const referenceId = await generateReferenceId(
      this.prisma.client,
      'referralInvitation',
      'REF',
    );

    return this.prisma.client.referralInvitation.create({
      data: {
        referenceId,
        code,
        inviterUserId,
        discountType: PromoDiscountType.PERCENT,
        discountValue: dto.discountPercent ?? DEFAULT_REFERRAL_DISCOUNT_PERCENT,
        status: ReferralInvitationStatus.OPEN,
      },
    });
  }

  listMine(inviterUserId: string) {
    return this.prisma.client.referralInvitation.findMany({
      where: { inviterUserId },
      orderBy: { createdAt: 'desc' },
    });
  }

  private randomCode(): string {
    return `REF${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
  }
}
