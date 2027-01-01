import type { PrismaClient } from '../../../../prisma/generated/client';

/** Spec §7.7: an average is shown only from five responses on. */
export const MIN_RATINGS_TO_SHOW = 5;

/** Spec §7.7: trainees rate after every fifth session and at course end. */
export const SESSIONS_PER_RATING = 5;

export interface RatingSummary {
  ratingCount: number;
  averageRating: number | null;
}

export const NO_RATINGS: RatingSummary = {
  ratingCount: 0,
  averageRating: null,
};

export function toRatingSummary(
  count: number,
  average: number | null,
): RatingSummary {
  return {
    ratingCount: count,
    averageRating:
      count >= MIN_RATINGS_TO_SHOW && average != null
        ? Number(average.toFixed(2))
        : null,
  };
}

/** Rating summary per trainer user id, in one query. */
export async function summarizeTrainerRatings(
  db: PrismaClient,
  trainerUserIds: string[],
): Promise<Map<string, RatingSummary>> {
  if (!trainerUserIds.length) return new Map();
  const groups = await db.feedbackRating.groupBy({
    by: ['trainerUserId'],
    where: { trainerUserId: { in: trainerUserIds } },
    _avg: { rating: true },
    _count: { _all: true },
  });
  return new Map(
    groups.map((g) => [
      g.trainerUserId as string,
      toRatingSummary(g._count._all, g._avg.rating),
    ]),
  );
}
