import { ExecutionContext, Injectable } from '@nestjs/common';
import { ThrottlerGuard, type ThrottlerModuleOptions } from '@nestjs/throttler';
import { Env } from '../../utils/env';

type ThrottledRequest = { ip?: string; user?: { id?: string } };

/**
 * Counts authenticated requests per user and anonymous ones per IP. Runs after
 * `BetterAuthGuard`, so `request.user` comes from a verified session.
 */
@Injectable()
export class UserThrottlerGuard extends ThrottlerGuard {
  protected getTracker(req: ThrottledRequest): Promise<string> {
    return Promise.resolve(
      req.user?.id ? `user:${req.user.id}` : `ip:${req.ip ?? 'unknown'}`,
    );
  }
}

export const userThrottlerOptions: ThrottlerModuleOptions = [
  {
    name: 'short',
    ttl: 60_000,
    limit: (context: ExecutionContext) =>
      context.switchToHttp().getRequest<ThrottledRequest>().user?.id
        ? Env.apiRateLimitPerUser
        : Env.apiRateLimitAnonymous,
  },
];
