import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import { FastifyRequest } from 'fastify';
import { Observable } from 'rxjs';
import { tap } from 'rxjs/operators';
import { LoggerService } from '../../logger/logger.service';

@Injectable()
export class LoggingInterceptor implements NestInterceptor {
  constructor(private readonly logger: LoggerService) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const req = context.switchToHttp().getRequest<FastifyRequest>();
    const { method, url } = req;
    const startTime = Date.now();

    this.logger.logWithMeta('info', 'Incoming request', {
      method,
      path: url,
      context: 'LoggingInterceptor',
    });

    return next.handle().pipe(
      tap({
        next: () => {
          const durationMs = Date.now() - startTime;
          const statusCode: number =
            context.switchToHttp().getResponse<{ statusCode: number }>()
              .statusCode ?? 200;
          this.logger.logWithMeta('info', 'Request completed', {
            method,
            path: url,
            statusCode,
            durationMs,
            context: 'LoggingInterceptor',
          });
        },
        error: () => {
          const durationMs = Date.now() - startTime;
          this.logger.logWithMeta('warn', 'Request failed', {
            method,
            path: url,
            durationMs,
            context: 'LoggingInterceptor',
          });
        },
      }),
    );
  }
}
