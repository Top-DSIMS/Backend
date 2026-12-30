import { evaluateFleetEligibility } from '../../../../src/modules/fleet/fleet.rules';

describe('evaluateFleetEligibility', () => {
  it('blocks scheduling on 180-day or 5,000 km locks', () => {
    const result = evaluateFleetEligibility({
      status: 'AVAILABLE',
      latestPreTripPassed: true,
      openWorkOrderCount: 0,
      hasOpenAccidentHold: false,
      lastServiceDate: new Date('2026-01-01T00:00:00Z'),
      lastServiceOdometerKm: 10000,
      currentOdometerKm: 15000,
      insuranceExpiryDate: new Date('2027-12-01T00:00:00Z'),
      registrationExpiryDate: new Date('2027-12-01T00:00:00Z'),
      roadworthinessExpiryDate: new Date('2027-12-01T00:00:00Z'),
      now: new Date('2026-12-27T00:00:00Z'),
    });

    expect(result.schedulable).toBe(false);
    expect(result.reasons.length).toBeGreaterThanOrEqual(2);
  });

  it('maps assigned vehicles to the MD Assigned status', () => {
    const {
      toMdVehicleStatus,
    } = require('../../../../src/modules/fleet/fleet.rules');
    expect(
      toMdVehicleStatus({
        status: 'ACTIVE',
        statusSubstate: 'AVAILABLE',
        assigned: true,
      }),
    ).toBe('Assigned');
  });
});
