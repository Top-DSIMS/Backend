export type MdVehicleStatus =
  | 'Available'
  | 'Assigned'
  | 'Under Maintenance'
  | 'Unavailable';

export interface VehicleLockEvaluationInput {
  status: string;
  statusSubstate?: string;
  latestPreTripPassed: boolean | null;
  openWorkOrderCount: number;
  hasOpenAccidentHold: boolean;
  lastServiceDate: Date | null;
  lastServiceOdometerKm: number;
  currentOdometerKm: number;
  insuranceExpiryDate: Date | null;
  registrationExpiryDate: Date | null;
  roadworthinessExpiryDate: Date | null;
  nextServiceDueDate?: Date | null;
  now: Date;
}

export function evaluateFleetEligibility(input: VehicleLockEvaluationInput) {
  const reasons: string[] = [];

  if (input.hasOpenAccidentHold) reasons.push('Vehicle is on ACCIDENT_HOLD');
  if (input.openWorkOrderCount > 0)
    reasons.push('Vehicle has open work orders');
  if (
    input.status === 'OUT_OF_SERVICE' ||
    input.status === 'UNAVAILABLE' ||
    input.status === 'RETIRED'
  ) {
    reasons.push(`Vehicle status is ${input.status}`);
  }
  if (input.statusSubstate && input.statusSubstate !== 'AVAILABLE') {
    reasons.push(`Vehicle condition is ${input.statusSubstate}`);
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

  if (input.nextServiceDueDate && input.nextServiceDueDate <= input.now) {
    reasons.push('Scheduled maintenance is overdue');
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

export function toMdVehicleStatus(input: {
  status: string;
  statusSubstate: string;
  assigned: boolean;
}): MdVehicleStatus {
  if (input.status === 'RETIRED' || input.status === 'OUT_OF_SERVICE') {
    return 'Unavailable';
  }
  if (
    input.statusSubstate === 'IN_WORKSHOP' ||
    input.statusSubstate === 'SERVICE_OVERDUE'
  ) {
    return 'Under Maintenance';
  }
  if (
    input.statusSubstate === 'ACCIDENT_HOLD' ||
    input.statusSubstate === 'DOCS_EXPIRED' ||
    input.statusSubstate === 'NEEDS_INSPECTION'
  ) {
    return 'Unavailable';
  }
  if (input.assigned) return 'Assigned';
  return 'Available';
}
