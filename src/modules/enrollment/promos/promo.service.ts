import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../../prisma/prisma.service';
import { generateReferenceId } from '../../../utils/reference-id';
import { CreatePromoCodeDto } from './dto/create-promo-code.dto';
import { UpdatePromoCodeDto } from './dto/update-promo-code.dto';

@Injectable()
export class PromoService {
  constructor(private readonly prisma: PrismaService) {}

  list() {
    return this.prisma.client.promoCode.findMany({
      orderBy: { createdAt: 'desc' },
    });
  }

  async create(dto: CreatePromoCodeDto) {
    const code = dto.code.trim().toUpperCase();
    const existing = await this.prisma.client.promoCode.findUnique({
      where: { code },
    });
    if (existing) throw new ConflictException('Promo code already exists');

    const referenceId = await generateReferenceId(
      this.prisma.client,
      'promoCode',
      'PRM',
    );
    return this.prisma.client.promoCode.create({
      data: {
        referenceId,
        code,
        discountType: dto.discountType,
        discountValue: dto.discountValue,
        maxUses: dto.maxUses,
        validFrom: dto.validFrom ? new Date(dto.validFrom) : new Date(),
        validUntil: dto.validUntil ? new Date(dto.validUntil) : undefined,
        eligibleCategories: dto.eligibleCategories ?? [],
        isActive: dto.isActive ?? true,
      },
    });
  }

  async update(id: string, dto: UpdatePromoCodeDto) {
    const existing = await this.prisma.client.promoCode.findUnique({
      where: { id },
    });
    if (!existing) throw new NotFoundException('Promo code not found');
    return this.prisma.client.promoCode.update({
      where: { id },
      data: {
        discountType: dto.discountType,
        discountValue: dto.discountValue,
        maxUses: dto.maxUses,
        validUntil: dto.validUntil ? new Date(dto.validUntil) : undefined,
        eligibleCategories: dto.eligibleCategories,
        isActive: dto.isActive,
      },
    });
  }
}
