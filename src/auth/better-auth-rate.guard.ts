import { Injectable } from '@nestjs/common';
import { ThrottlerGuard } from '@nestjs/throttler';

/**
 * Extends {@link ThrottlerGuard} for consistency with the global throttling stack.
 * The Better Auth Node handler is mounted on raw Fastify routes; use
 * {@link BetterAuthRateLimitService} there. This guard can wrap future Nest proxies
 * for Better Auth if those routes move into the Nest pipeline.
 */
@Injectable()
export class BetterAuthRateGuard extends ThrottlerGuard {}
