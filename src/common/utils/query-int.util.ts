/**
 * Reads an integer query parameter. With implicit conversion enabled a missing
 * `@Query('limit') limit?: number` arrives as `NaN`, not `undefined`, so callers
 * must not rely on `limit != null`.
 */
export function queryInt(
  value: number | string | undefined,
  {
    min = 0,
    max = Number.MAX_SAFE_INTEGER,
  }: { min?: number; max?: number } = {},
): number | undefined {
  const n = Math.trunc(Number(value ?? NaN));
  return Number.isFinite(n) ? Math.min(Math.max(min, n), max) : undefined;
}
