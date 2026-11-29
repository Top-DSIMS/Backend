import { money } from '@/modules/financial/common/money.util';
import { ledgerDeltasForType } from '@/modules/financial/common/signed-amount.util';

describe('ledgerDeltasForType', () => {
  it('TOPUP credits available', () => {
    const d = ledgerDeltasForType('TOPUP', money('50'));
    expect(d.availableDelta.eq(50)).toBe(true);
    expect(d.lockedDelta.eq(0)).toBe(true);
  });

  it('ADJUSTMENT uses signed amount', () => {
    const d = ledgerDeltasForType('ADJUSTMENT', money('-10'));
    expect(d.availableDelta.eq(-10)).toBe(true);
  });
});
