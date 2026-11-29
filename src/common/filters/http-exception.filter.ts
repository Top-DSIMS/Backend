import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Injectable,
} from '@nestjs/common';
import { FastifyReply, FastifyRequest } from 'fastify';
import { getCorrelationId } from '../../logger/async-context';
import { LoggerService } from '../../logger/logger.service';
import { Env } from '../../utils/env';

@Injectable()
@Catch()
export class HttpExceptionFilter implements ExceptionFilter {
  constructor(private readonly logger: LoggerService) {}

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const reply = ctx.getResponse<FastifyReply>();
    const request = ctx.getRequest<FastifyRequest>();

    const isHttpException = exception instanceof HttpException;
    const statusCode = isHttpException
      ? exception.getStatus()
      : HttpStatus.INTERNAL_SERVER_ERROR;

    let message: string;
    let error: string;

    if (isHttpException) {
      const response = exception.getResponse();
      if (typeof response === 'string') {
        message = response;
        error = exception.message;
      } else if (typeof response === 'object' && response !== null) {
        const res = response as Record<string, unknown>;
        message = Array.isArray(res['message'])
          ? (res['message'] as string[]).join(', ')
          : ((res['message'] as string) ?? exception.message);
        error = (res['error'] as string) ?? exception.name;
      } else {
        message = exception.message;
        error = exception.name;
      }
    } else {
      message = 'Internal server error';
      error = 'Internal Server Error';
    }

    const correlationId = getCorrelationId();
    const isProduction = process.env.NODE_ENV === 'production';

    if (statusCode >= 500) {
      const detail =
        exception instanceof Error
          ? `${exception.message}\n${exception.stack ?? ''}`
          : String(exception);
      this.logger.error(message, detail, 'HttpExceptionFilter');
      if (Env.sentryDsn) {
        const err =
          exception instanceof Error
            ? exception
            : new Error(typeof exception === 'string' ? exception : message);
        void import('@sentry/node').then((Sentry) => {
          Sentry.captureException(err, {
            tags: {
              correlationId: correlationId ?? 'none',
              httpStatus: String(statusCode),
            },
            extra: { path: request.url },
          });
        });
      }
    }

    const body: Record<string, unknown> = {
      success: false,
      statusCode,
      message,
      error,
      correlationId: correlationId ?? null,
      timestamp: new Date().toISOString(),
      path: request.url,
    };

    if (!isProduction && exception instanceof Error && exception.stack) {
      body['stack'] = exception.stack;
    }

    void reply.status(statusCode).send(body);
  }
}
