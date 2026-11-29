import { Injectable } from '@nestjs/common';
import {
  FeeRule,
  FeeRuleAppliesTo,
  FeeRuleType,
  Prisma,
} from '../../../../prisma/generated/client';
import { PrismaService } from '../../../prisma/prisma.service';
import { money, roundMoney, type Decimal } from './money.util';

export type FeeLine = {
  ruleId: string;
  slug: string;
  name: string;
  feeType: FeeRuleType;
  amount: Decimal;
};

export type FeeCalculationResult = {
  lines: FeeLine[];
  totalFee: Decimal;
  totalTax: Decimal;
  netAmount: Decimal;
};

@Injectable()
export class FeeCalculatorService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Pure calculation from an in-memory rule list (for tests / previews).
   */
  calculateFromRules(
    rules: FeeRule[],
    baseAmount: Prisma.Decimal,
    decimalPlaces: number,
  ): FeeCalculationResult {
    const lines: FeeLine[] = [];
    let totalFee = money(0);
    let totalTax = money(0);
    const sorted = [...rules].sort((a, b) => a.priority - b.priority);
    let running = baseAmount;

    for (const rule of sorted) {
      if (!rule.isActive) continue;
      let lineAmount = money(0);
      switch (rule.feeType) {
        case 'PERCENTAGE': {
          const pct = rule.percentage ?? money(0);
          lineAmount = roundMoney(running.mul(pct).div(100), decimalPlaces);
          break;
        }
        case 'FIXED':
          lineAmount = roundMoney(rule.fixedAmount ?? money(0), decimalPlaces);
          break;
        case 'VAT': {
          const pct = rule.percentage ?? money(0);
          lineAmount = roundMoney(running.mul(pct).div(100), decimalPlaces);
          break;
        }
        case 'TIERED': {
          const tiers = rule.tiers as
            | { min: string; max?: string; rate: string }[]
            | null;
          if (tiers?.length) {
            const amt = running.toNumber();
            for (const t of tiers) {
              const min = Number(t.min);
              const max = t.max != null ? Number(t.max) : Infinity;
              if (amt >= min && amt <= max) {
                lineAmount = roundMoney(
                  running.mul(t.rate).div(100),
                  decimalPlaces,
                );
                break;
              }
            }
          }
          break;
        }
        default:
          break;
      }
      if (lineAmount.eq(0)) continue;
      lines.push({
        ruleId: rule.id,
        slug: rule.slug,
        name: rule.name,
        feeType: rule.feeType,
        amount: lineAmount,
      });
      if (rule.feeType === 'VAT') {
        totalTax = totalTax.add(lineAmount);
      } else {
        totalFee = totalFee.add(lineAmount);
      }
      if (rule.stackable) {
        running = running.add(lineAmount);
      }
    }

    const netAmount = baseAmount.add(totalFee).add(totalTax);
    return { lines, totalFee, totalTax, netAmount };
  }

  async calculateForContext(params: {
    appliesTo: FeeRuleAppliesTo;
    currencyCode: string;
    baseAmount: Prisma.Decimal;
    entityType?: string | null;
    at?: Date;
  }): Promise<FeeCalculationResult> {
    const at = params.at ?? new Date();
    const currency = await this.prisma.client.currency.findUnique({
      where: { code: params.currencyCode },
    });
    const dp = currency?.decimalPlaces ?? 2;

    const entityFilter = params.entityType
      ? { OR: [{ entityType: null }, { entityType: params.entityType }] }
      : { entityType: null };

    const rules = await this.prisma.client.feeRule.findMany({
      where: {
        isActive: true,
        appliesTo: params.appliesTo,
        effectiveFrom: { lte: at },
        OR: [{ effectiveUntil: null }, { effectiveUntil: { gt: at } }],
        AND: [
          {
            OR: [{ currencyCode: null }, { currencyCode: params.currencyCode }],
          },
          entityFilter,
        ],
      },
      orderBy: [{ priority: 'asc' }, { createdAt: 'asc' }],
    });

    return this.calculateFromRules(rules, params.baseAmount, dp);
  }
}
