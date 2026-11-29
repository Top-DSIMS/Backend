import { Inject, Injectable } from '@nestjs/common';
import { getStorageToken, type ThrottlerStorage } from '@nestjs/throttler';

const BETTER_AUTH_TTL_MS = 60_000;
const BETTER_AUTH_LIMIT = 10;
const BETTER_AUTH_THROTTLER_NAME = 'betterAuth';

/**
 * Applies the same {@link ThrottlerStorage} used by {@link ThrottlerGuard} to the
 * raw Fastify Better Auth mount, so limits can later be backed by a distributed store.
 */
@Injectable()
export class BetterAuthRateLimitService {
  constructor(
    @Inject(getStorageToken()) private readonly storage: ThrottlerStorage,
  ) {}

  /**
   * Records this request against the IP tracker. Returns true if the client should
   * receive HTTP 429 (same semantics as exceeding the Nest throttler limit).
   */
  async isRateLimited(ip: string): Promise<boolean> {
    const key = `better-auth:${ip}`;
    const record = await this.storage.increment(
      key,
      BETTER_AUTH_TTL_MS,
      BETTER_AUTH_LIMIT,
      BETTER_AUTH_TTL_MS,
      BETTER_AUTH_THROTTLER_NAME,
    );
    return record.isBlocked || record.totalHits > BETTER_AUTH_LIMIT;
  }
}
