import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../../prisma/prisma.service';
import { makeReferenceId } from '../common/reference-id.util';
import { money } from '../common/money.util';
import { CreateFeeRuleDto } from './dto/create-fee-rule.dto';
import { UpdateFeeRuleDto } from './dto/update-fee-rule.dto';

@Injectable()
export class FeeRuleService {
  constructor(private readonly prisma: PrismaService) {}

  list() {
    return this.prisma.client.feeRule.findMany({
      orderBy: [{ priority: 'asc' }, { slug: 'asc' }],
    });
  }

  async create(dto: CreateFeeRuleDto) {
    return this.prisma.client.feeRule.create({
      data: {
        referenceId: makeReferenceId('FEE'),
        name: dto.name,
        slug: dto.slug,
        feeType: dto.feeType,
        appliesTo: dto.appliesTo,
        entityType: dto.entityType,
        currencyCode: dto.currencyCode?.toUpperCase(),
        percentage: dto.percentage != null ? money(dto.percentage) : null,
        fixedAmount: dto.fixedAmount != null ? money(dto.fixedAmount) : null,
        tiers: dto.tiers ?? undefined,
        stackable: dto.stackable ?? true,
        priority: dto.priority ?? 0,
        effectiveFrom: dto.effectiveFrom
          ? new Date(dto.effectiveFrom)
          : new Date(),
        effectiveUntil: dto.effectiveUntil
          ? new Date(dto.effectiveUntil)
          : null,
        isActive: dto.isActive ?? true,
      },
    });
  }

  async update(id: string, dto: UpdateFeeRuleDto) {
    await this.getOrThrow(id);
    const data: Record<string, unknown> = {};
    if (dto.name !== undefined) data.name = dto.name;
    if (dto.slug !== undefined) data.slug = dto.slug;
    if (dto.feeType !== undefined) data.feeType = dto.feeType;
    if (dto.appliesTo !== undefined) data.appliesTo = dto.appliesTo;
    if (dto.entityType !== undefined) data.entityType = dto.entityType;
    if (dto.currencyCode !== undefined) {
      data.currencyCode = dto.currencyCode?.toUpperCase() ?? null;
    }
    if (dto.percentage !== undefined) {
      data.percentage =
        dto.percentage === null || dto.percentage === ''
          ? null
          : money(dto.percentage);
    }
    if (dto.fixedAmount !== undefined) {
      data.fixedAmount =
        dto.fixedAmount === null || dto.fixedAmount === ''
          ? null
          : money(dto.fixedAmount);
    }
    if (dto.tiers !== undefined) data.tiers = dto.tiers;
    if (dto.stackable !== undefined) data.stackable = dto.stackable;
    if (dto.priority !== undefined) data.priority = dto.priority;
    if (dto.effectiveFrom !== undefined) {
      data.effectiveFrom = dto.effectiveFrom
        ? new Date(dto.effectiveFrom)
        : undefined;
    }
    if (dto.effectiveUntil !== undefined) {
      data.effectiveUntil =
        dto.effectiveUntil === null
          ? null
          : dto.effectiveUntil
            ? new Date(dto.effectiveUntil)
            : undefined;
    }
    if (dto.isActive !== undefined) data.isActive = dto.isActive;
    return this.prisma.client.feeRule.update({
      where: { id },
      data: data as never,
    });
  }

  async remove(id: string) {
    await this.getOrThrow(id);
    return this.prisma.client.feeRule.delete({ where: { id } });
  }

  async getOrThrow(id: string) {
    const row = await this.prisma.client.feeRule.findUnique({ where: { id } });
    if (!row) throw new NotFoundException('Fee rule not found');
    return row;
  }
}
