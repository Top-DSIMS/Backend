import { of, throwError } from 'rxjs';
import { ExecutionContext } from '@nestjs/common';
import { LoggingInterceptor } from '@/common/interceptors/logging.interceptor';
import { LoggerService } from '@/logger/logger.service';

describe('LoggingInterceptor', () => {
  it('logs incoming and completed request', (done) => {
    const logger = {
      logWithMeta: jest.fn(),
    };
    const interceptor = new LoggingInterceptor(
      logger as unknown as LoggerService,
    );

    const req = { method: 'GET', url: '/api/v1/x' };
    const res = { statusCode: 200 };
    const context = {
      switchToHttp: () => ({
        getRequest: () => req,
        getResponse: () => res,
      }),
    } as unknown as ExecutionContext;

    interceptor.intercept(context, { handle: () => of('ok') }).subscribe({
      next: () => {
        expect(logger.logWithMeta).toHaveBeenCalledWith(
          'info',
          'Incoming request',
          expect.objectContaining({ method: 'GET', path: '/api/v1/x' }),
        );
        expect(logger.logWithMeta).toHaveBeenCalledWith(
          'info',
          'Request completed',
          expect.objectContaining({
            statusCode: 200,
            durationMs: expect.any(Number),
          }),
        );
        done();
      },
    });
  });

  it('logs warn on handler error', (done) => {
    const logger = { logWithMeta: jest.fn() };
    const interceptor = new LoggingInterceptor(
      logger as unknown as LoggerService,
    );
    const context = {
      switchToHttp: () => ({
        getRequest: () => ({ method: 'POST', url: '/y' }),
        getResponse: () => ({ statusCode: 500 }),
      }),
    } as unknown as ExecutionContext;

    interceptor
      .intercept(context, { handle: () => throwError(() => new Error('fail')) })
      .subscribe({
        error: () => {
          expect(logger.logWithMeta).toHaveBeenCalledWith(
            'warn',
            'Request failed',
            expect.objectContaining({ method: 'POST' }),
          );
          done();
        },
      });
  });
});
