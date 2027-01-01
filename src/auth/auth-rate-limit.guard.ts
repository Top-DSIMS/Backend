import {
  CanActivate,
  ExecutionContext,
  HttpException,
  HttpStatus,
  Injectable,
} from '@nestjs/common';
import type { FastifyReply, FastifyRequest } from 'fastify';
import { BetterAuthRateLimitService } from './better-auth-rate-limit.service';

/** Applies {@link BetterAuthRateLimitService} to Nest auth routes. */
@Injectable()
export class AuthRateLimitGuard implements CanActivate {
  constructor(private readonly rateLimit: BetterAuthRateLimitService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const http = context.switchToHttp();
    const req = http.getRequest<FastifyRequest>();
    const limited = await this.rateLimit.isRateLimited({
      ip: req.ip,
      url: req.url,
      headers: req.headers,
      body: req.body,
    });
    if (limited) {
      void http.getResponse<FastifyReply>().header('Retry-After', '60');
      throw new HttpException(
        'Too many authentication requests',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
    return true;
  }
}
