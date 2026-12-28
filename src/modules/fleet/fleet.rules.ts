export interface VehicleLockEvaluationInput {
  status: string;
  latestPreTripPassed: boolean | null;
  openWorkOrderCount: number;
  hasOpenAccidentHold: boolean;
  lastServiceDate: Date | null;
  lastServiceOdometerKm: number;
  currentOdometerKm: number;
  insuranceExpiryDate: Date | null;
  registrationExpiryDate: Date | null;
  roadworthinessExpiryDate: Date | null;
  now: Date;
}

export function evaluateFleetEligibility(input: VehicleLockEvaluationInput) {
  const reasons: string[] = [];

  if (input.hasOpenAccidentHold) reasons.push('Vehicle is on ACCIDENT_HOLD');
  if (input.openWorkOrderCount > 0)
    reasons.push('Vehicle has open work orders');
  if (input.status === 'OUT_OF_SERVICE' || input.status === 'UNAVAILABLE') {
    reasons.push(`Vehicle status is ${input.status}`);
  }
  if (input.latestPreTripPassed === false) {
    reasons.push('Latest pre-trip inspection failed');
  }

  if (input.lastServiceDate) {
    const daysSince = Math.floor(
      (input.now.getTime() - input.lastServiceDate.getTime()) / 86_400_000,
    );
    if (daysSince >= 180) reasons.push('180-day maintenance lock triggered');
  }

  if (input.currentOdometerKm - input.lastServiceOdometerKm >= 5000) {
    reasons.push('5,000 km maintenance lock triggered');
  }

  const expiryChecks: Array<[Date | null, string]> = [
    [input.insuranceExpiryDate, 'Insurance expired'],
    [input.registrationExpiryDate, 'Registration expired'],
    [input.roadworthinessExpiryDate, 'Roadworthiness certificate expired'],
  ];

  for (const [date, label] of expiryChecks) {
    if (date && date <= input.now) reasons.push(label);
  }

  return {
    schedulable: reasons.length === 0,
    reasons,
  };
}
