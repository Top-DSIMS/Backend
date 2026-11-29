import type { ArgumentsHost } from '@nestjs/common';
import { HttpStatus } from '@nestjs/common';
import { PrismaClientKnownRequestError } from '@generated-prisma-namespace';
import { PrismaExceptionFilter } from '@/common/filters/prisma-exception.filter';
import { LoggerService } from '@/logger/logger.service';

describe('PrismaExceptionFilter', () => {
  let filter: PrismaExceptionFilter;

  function createHost(sendMock: jest.Mock) {
    const statusMock = jest.fn().mockReturnValue({ send: sendMock });
    return {
      host: {
        switchToHttp: () => ({
          getResponse: () => ({ status: statusMock }),
          getRequest: () => ({ url: '/api/v1/x' }),
        }),
      } as unknown as ArgumentsHost,
      statusMock,
    };
  }

  beforeEach(() => {
    filter = new PrismaExceptionFilter({} as unknown as LoggerService);
  });

  it('maps P2002 to 409', () => {
    const sendMock = jest.fn();
    const { host, statusMock } = createHost(sendMock);
    const err = new PrismaClientKnownRequestError('msg', {
      code: 'P2002',
      clientVersion: 'test',
      meta: { target: ['email'] },
    });
    filter.catch(err, host);
    expect(statusMock).toHaveBeenCalledWith(HttpStatus.CONFLICT);
    expect(sendMock).toHaveBeenCalledWith(
      expect.objectContaining({
        statusCode: HttpStatus.CONFLICT,
        success: false,
      }),
    );
  });

  it('maps P2025 to 404', () => {
    const sendMock = jest.fn();
    const { host, statusMock } = createHost(sendMock);
    const err = new PrismaClientKnownRequestError('msg', {
      code: 'P2025',
      clientVersion: 'test',
    });
    filter.catch(err, host);
    expect(statusMock).toHaveBeenCalledWith(HttpStatus.NOT_FOUND);
  });

  it('maps P2003 to 400', () => {
    const sendMock = jest.fn();
    const { host, statusMock } = createHost(sendMock);
    const err = new PrismaClientKnownRequestError('msg', {
      code: 'P2003',
      clientVersion: 'test',
    });
    filter.catch(err, host);
    expect(statusMock).toHaveBeenCalledWith(HttpStatus.BAD_REQUEST);
  });
});
