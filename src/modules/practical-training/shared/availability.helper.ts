/**
 * Helpers for HH:mm time-window parsing and overlap detection in UTC.
 */

export function toMinutesOfDay(hhmm: string): number {
  const [hStr, mStr] = hhmm.split(':');
  const h = Number(hStr);
  const m = Number(mStr);
  if (!Number.isFinite(h) || !Number.isFinite(m)) {
    return -1;
  }
  return h * 60 + m;
}

export function dateToUtcMinutesOfDay(date: Date): number {
  return date.getUTCHours() * 60 + date.getUTCMinutes();
}

export function intervalsOverlap(
  aStart: Date,
  aEnd: Date,
  bStart: Date,
  bEnd: Date,
): boolean {
  return aStart < bEnd && aEnd > bStart;
}

export interface RecurringAvailabilityWindow {
  dayOfWeek: number;
  startTime: string;
  endTime: string;
  isAvailable: boolean;
  effectiveFrom: Date;
  effectiveUntil: Date | null;
}

/**
 * Checks whether `[startAt, endAt)` is permitted by a set of recurring availability windows.
 * - If `windows.length === 0`, returns `true` (no recurring restrictions configured).
 * - If `windows` has any `isAvailable: true` entries, `[startAt, endAt)` must fall
 *   within at least one active `isAvailable: true` window on `startAt.getUTCDay()`.
 * - Any active `isAvailable: false` window that overlaps `[startAt, endAt)` rejects it.
 */
export function isWithinRecurringAvailability(
  windows: RecurringAvailabilityWindow[],
  startAt: Date,
  endAt: Date,
): boolean {
  if (windows.length === 0) {
    return true;
  }

  const day = startAt.getUTCDay();
  // Must not span across UTC midnight for single-day window check
  if (
    endAt.getUTCDate() !== startAt.getUTCDate() &&
    dateToUtcMinutesOfDay(endAt) !== 0
  ) {
    return false;
  }

  const reqStartMin = dateToUtcMinutesOfDay(startAt);
  const rawEndMin = dateToUtcMinutesOfDay(endAt);
  const reqEndMin = rawEndMin === 0 && endAt > startAt ? 24 * 60 : rawEndMin;

  const activeForDay = windows.filter((w) => {
    if (w.dayOfWeek !== day) return false;
    if (w.effectiveFrom > startAt) return false;
    if (w.effectiveUntil && w.effectiveUntil < endAt) return false;
    return true;
  });

  // Reject if any explicit unavailable window overlaps
  for (const w of activeForDay) {
    if (!w.isAvailable) {
      const wStart = toMinutesOfDay(w.startTime);
      const wEnd = toMinutesOfDay(w.endTime);
      if (reqStartMin < wEnd && reqEndMin > wStart) {
        return false;
      }
    }
  }

  const hasPositiveRules = windows.some((w) => w.isAvailable);
  if (!hasPositiveRules) {
    return true;
  }

  return activeForDay.some((w) => {
    if (!w.isAvailable) return false;
    const wStart = toMinutesOfDay(w.startTime);
    const wEnd = toMinutesOfDay(w.endTime);
    return reqStartMin >= wStart && reqEndMin <= wEnd;
  });
}
