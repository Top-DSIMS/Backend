import { FuelService } from '../../../../src/modules/fuel/fuel.service';
import { calculateWeeklyFuelAmount } from '../../../../src/modules/operations/ops.constants';

describe('FuelService.calculateEntitlement', () => {
  it('computes 25.60 L for 320 km at 12.5 km/L and flags >15% variance', () => {
    const service = new FuelService({} as any);
    const receipt = Buffer.from('receipt');
    const gauge = Buffer.from('gauge');

    const ok = service.calculateEntitlement({
      previousOdometerKm: 1000,
      currentOdometerKm: 1320,
      baselineKmPerLiter: 12.5,
      requestedLiters: 26,
      receiptBuffer: receipt,
      gaugeBuffer: gauge,
    });
    expect(ok.expectedLiters).toBe(25.6);
    expect(ok.flaggedOver15Pct).toBe(false);

    const flagged = service.calculateEntitlement({
      previousOdometerKm: 1000,
      currentOdometerKm: 1320,
      baselineKmPerLiter: 12.5,
      requestedLiters: 33,
      receiptBuffer: receipt,
      gaugeBuffer: gauge,
    });
    expect(flagged.flaggedOver15Pct).toBe(true);
  });
});

describe('weekly fuel allocation', () => {
  it('calculates allocation from trainee count', () => {
    expect(calculateWeeklyFuelAmount(4, 500)).toBe(2000);
  });
});
