import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpStatus,
  Injectable,
} from '@nestjs/common';
import { PrismaClientKnownRequestError } from '../../../prisma/generated/internal/prismaNamespace';
import { FastifyReply, FastifyRequest } from 'fastify';
import { getCorrelationId } from '../../logger/async-context';
import { LoggerService } from '../../logger/logger.service';

@Injectable()
@Catch(PrismaClientKnownRequestError)
export class PrismaExceptionFilter implements ExceptionFilter {
  constructor(private readonly logger: LoggerService) {}

  catch(exception: PrismaClientKnownRequestError, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const reply = ctx.getResponse<FastifyReply>();
    const request = ctx.getRequest<FastifyRequest>();

    const { statusCode, message } = this.mapPrismaError(exception);

    if (statusCode >= 500) {
      this.logger.error(
        message,
        `${exception.code}: ${exception.message}\n${exception.stack ?? ''}`,
        'PrismaExceptionFilter',
      );
    }

    const correlationId = getCorrelationId();
    const isProduction = process.env.NODE_ENV === 'production';

    const errorName =
      statusCode === HttpStatus.CONFLICT
        ? 'Conflict'
        : statusCode === HttpStatus.NOT_FOUND
          ? 'Not Found'
          : statusCode === HttpStatus.BAD_REQUEST
            ? 'Bad Request'
            : 'Internal Server Error';

    const body: Record<string, unknown> = {
      success: false,
      statusCode,
      message,
      error: errorName,
      correlationId: correlationId ?? null,
      timestamp: new Date().toISOString(),
      path: request.url,
    };

    if (!isProduction && exception.stack) {
      body['stack'] = exception.stack;
    }

    void reply.status(statusCode).send(body);
  }

  private mapPrismaError(exception: PrismaClientKnownRequestError): {
    statusCode: number;
    message: string;
  } {
    switch (exception.code) {
      case 'P2002': {
        const meta = exception.meta as { target?: string[] } | undefined;
        const target = meta?.target?.join(', ') ?? 'field';
        return {
          statusCode: HttpStatus.CONFLICT,
          message: `A record with this ${target} already exists`,
        };
      }
      case 'P2025':
        return {
          statusCode: HttpStatus.NOT_FOUND,
          message: 'Record not found',
        };
      case 'P2003':
        return {
          statusCode: HttpStatus.BAD_REQUEST,
          message: 'Related record constraint failed',
        };
      default:
        return {
          statusCode: HttpStatus.INTERNAL_SERVER_ERROR,
          message: 'Database error',
        };
    }
  }
}
