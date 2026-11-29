import { HttpException, HttpStatus } from '@nestjs/common';
import type { ArgumentsHost } from '@nestjs/common';
import { HttpExceptionFilter } from '@/common/filters/http-exception.filter';
import { LoggerService } from '@/logger/logger.service';

describe('HttpExceptionFilter', () => {
  let filter: HttpExceptionFilter;
  let logger: jest.Mocked<Pick<LoggerService, 'error'>>;

  function createHost(statusMock: jest.Mock): ArgumentsHost {
    return {
      switchToHttp: () => ({
        getResponse: () => ({
          status: statusMock,
        }),
        getRequest: () => ({
          url: '/api/v1/test',
        }),
      }),
    } as unknown as ArgumentsHost;
  }

  beforeEach(() => {
    logger = { error: jest.fn() };
    filter = new HttpExceptionFilter(logger as unknown as LoggerService);
  });

  it('maps HttpException to status and body', () => {
    const statusMock = jest.fn().mockReturnValue({ send: jest.fn() });
    const sendMock = jest.fn();
    statusMock.mockReturnValue({ send: sendMock });

    filter.catch(
      new HttpException('Not allowed', HttpStatus.FORBIDDEN),
      createHost(statusMock),
    );

    expect(statusMock).toHaveBeenCalledWith(HttpStatus.FORBIDDEN);
    expect(sendMock).toHaveBeenCalledWith(
      expect.objectContaining({
        success: false,
        statusCode: HttpStatus.FORBIDDEN,
        message: 'Not allowed',
        path: '/api/v1/test',
      }),
    );
  });

  it('returns 500 for unknown errors and logs', () => {
    const sendMock = jest.fn();
    const statusMock = jest.fn().mockReturnValue({ send: sendMock });

    filter.catch(new Error('boom'), createHost(statusMock));

    expect(logger.error).toHaveBeenCalled();
    expect(statusMock).toHaveBeenCalledWith(HttpStatus.INTERNAL_SERVER_ERROR);
    expect(sendMock).toHaveBeenCalledWith(
      expect.objectContaining({
        success: false,
        statusCode: HttpStatus.INTERNAL_SERVER_ERROR,
        message: 'Internal server error',
      }),
    );
  });
});
