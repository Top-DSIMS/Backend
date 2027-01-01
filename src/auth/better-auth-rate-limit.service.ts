import { Inject, Injectable } from '@nestjs/common';
import { getStorageToken, type ThrottlerStorage } from '@nestjs/throttler';
import { Env } from '../utils/env';
import {
  accountKeyFromBody,
  classifyAuthRequest,
  sessionKeyFromHeaders,
} from './auth-rate-limit.util';

const TTL_MS = 60_000;
const THROTTLER_NAME = 'auth';

export interface AuthRateLimitRequest {
  ip: string;
  url: string;
  headers: Record<string, string | string[] | undefined>;
  body?: unknown;
}

/**
 * Rate limits for the auth surface, shared by the raw Better Auth mount and the
 * Nest `AuthController` so switching endpoint does not buy extra attempts. Uses
 * the same {@link ThrottlerStorage} as {@link ThrottlerGuard}.
 *
 * The portals call this API from a server-side proxy, so many users share one IP.
 * - Credential attempts are counted per IP **and target account**, with a higher
 *   ceiling per IP against password spraying.
 * - Session calls are counted per session, so one busy user never locks out others.
 */
@Injectable()
export class BetterAuthRateLimitService {
  constructor(
    @Inject(getStorageToken()) private readonly storage: ThrottlerStorage,
  ) {}

  /** Records the request; returns true when it should receive HTTP 429. */
  async isRateLimited(request: AuthRateLimitRequest): Promise<boolean> {
    const { ip, url, headers, body } = request;
    if (classifyAuthRequest(url) === 'session') {
      const key = sessionKeyFromHeaders(headers) ?? accountKeyFromBody(body);
      return key
        ? this.hit(`session:${key}`, Env.sessionRateLimitPerMinute)
        : this.hit(`session-ip:${ip}`, Env.sessionRateLimitPerMinute);
    }

    const account = accountKeyFromBody(body) ?? 'none';
    const [accountLimited, ipLimited] = await Promise.all([
      this.hit(`account:${ip}:${account}`, Env.authRateLimitPerAccount),
      this.hit(`ip:${ip}`, Env.authRateLimitPerIp),
    ]);
    return accountLimited || ipLimited;
  }

  private async hit(key: string, limit: number): Promise<boolean> {
    const record = await this.storage.increment(
      `auth:${key}`,
      TTL_MS,
      limit,
      TTL_MS,
      THROTTLER_NAME,
    );
    return record.isBlocked || record.totalHits > limit;
  }
}
