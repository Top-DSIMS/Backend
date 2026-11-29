import { Injectable, Inject } from '@nestjs/common';
import { WINSTON_MODULE_PROVIDER } from 'nest-winston';
import { Logger } from 'winston';
import { getCorrelationId } from './async-context';

@Injectable()
export class LoggerService {
  constructor(
    @Inject(WINSTON_MODULE_PROVIDER) private readonly winston: Logger,
  ) {}

  private meta(
    optionalMeta?: Record<string, unknown>,
  ): Record<string, unknown> {
    const correlationId = getCorrelationId();
    const base = correlationId ? { correlationId } : {};
    return optionalMeta ? { ...base, ...optionalMeta } : base;
  }

  log(message: string, context?: string): void {
    this.winston.info(message, this.meta(context ? { context } : undefined));
  }

  error(message: string, stackOrContext?: string, context?: string): void {
    const meta = this.meta(
      context
        ? { context, stack: stackOrContext }
        : stackOrContext
          ? { stack: stackOrContext }
          : undefined,
    );
    this.winston.error(message, meta);
  }

  warn(message: string, context?: string): void {
    this.winston.warn(message, this.meta(context ? { context } : undefined));
  }

  debug(message: string, context?: string): void {
    this.winston.debug(message, this.meta(context ? { context } : undefined));
  }

  verbose(message: string, context?: string): void {
    this.winston.verbose(message, this.meta(context ? { context } : undefined));
  }

  logWithMeta(
    level: 'debug' | 'info' | 'warn' | 'error',
    message: string,
    meta?: Record<string, unknown>,
  ): void {
    this.winston.log(level, message, this.meta(meta));
  }
}
