import { FeeRule, FeeRuleType, FeeRuleAppliesTo } from '@generated-client';
import { FeeCalculatorService } from '@/modules/financial/common/fee-calculator.service';
import { PrismaService } from '@/prisma/prisma.service';
import { money } from '@/modules/financial/common/money.util';

describe('FeeCalculatorService', () => {
  it('calculateFromRules applies VAT and percentage', () => {
    const prisma = {
      client: {
        feeRule: { findMany: jest.fn() },
        currency: { findUnique: jest.fn() },
      },
    } as unknown as PrismaService;
    const svc = new FeeCalculatorService(prisma);
    const rules = [
      {
        id: '1',
        referenceId: 'FEE-1',
        name: 'VAT',
        slug: 'vat',
        feeType: FeeRuleType.VAT,
        appliesTo: FeeRuleAppliesTo.INVOICE_ITEM,
        entityType: null,
        currencyCode: null,
        percentage: money('15'),
        fixedAmount: null,
        tiers: null,
        stackable: true,
        priority: 0,
        effectiveFrom: new Date(),
        effectiveUntil: null,
        isActive: true,
        metadata: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
      {
        id: '2',
        referenceId: 'FEE-2',
        name: 'Fee',
        slug: 'fee',
        feeType: FeeRuleType.PERCENTAGE,
        appliesTo: FeeRuleAppliesTo.INVOICE_ITEM,
        entityType: null,
        currencyCode: null,
        percentage: money('2'),
        fixedAmount: null,
        tiers: null,
        stackable: true,
        priority: 1,
        effectiveFrom: new Date(),
        effectiveUntil: null,
        isActive: true,
        metadata: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    ];

    const base = money('100');
    const result = svc.calculateFromRules(rules as FeeRule[], base, 2);
    expect(result.totalTax.gt(0)).toBe(true);
    expect(result.totalFee.gt(0)).toBe(true);
    expect(result.lines.length).toBeGreaterThanOrEqual(1);
  });
});
