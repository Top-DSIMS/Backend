export const DEFAULT_FUEL_ETB_PER_TRAINEE = 500;
export const DOCUMENT_EXPIRY_REMINDER_DAYS = 30;
export const MAINTENANCE_REMINDER_DAYS = 14;
export const OPS_REMINDER_INTERVAL_MS = 60 * 60 * 1000;

export function weekBounds(input?: Date | string) {
  const source = input ? new Date(input) : new Date();
  const weekStart = new Date(
    Date.UTC(
      source.getUTCFullYear(),
      source.getUTCMonth(),
      source.getUTCDate(),
    ),
  );
  const day = weekStart.getUTCDay();
  const mondayOffset = (day + 6) % 7;
  weekStart.setUTCDate(weekStart.getUTCDate() - mondayOffset);
  const weekEnd = new Date(weekStart);
  weekEnd.setUTCDate(weekEnd.getUTCDate() + 7);
  return { weekStart, weekEnd };
}

export function calculateWeeklyFuelAmount(
  traineeCount: number,
  amountPerTrainee: number,
) {
  return Number((traineeCount * amountPerTrainee).toFixed(4));
}
