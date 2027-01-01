import { Controller, Get, HttpCode, HttpStatus, Res } from '@nestjs/common';
import {
  ApiOkResponse,
  ApiOperation,
  ApiServiceUnavailableResponse,
  ApiTags,
} from '@nestjs/swagger';
import { SkipThrottle } from '@nestjs/throttler';
import { FastifyReply } from 'fastify';
import { Public } from '../common/decorators/public.decorator';
import { DEFAULT_APP_NAME } from '../config/env.schema';
import { Env } from '../utils/env';
import { HealthService } from './health.service';

@ApiTags('Health')
@Public()
@SkipThrottle()
@Controller('health')
export class HealthController {
  constructor(private readonly healthService: HealthService) {}

  /**
   * Simple liveness probe — fast, no I/O.
   * Use this for load-balancer / container health checks.
   */
  @Get('live')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Liveness probe (no I/O)' })
  @ApiOkResponse({
    description: 'Service process is alive',
    schema: {
      example: {
        status: 'ok',
        timestamp: '2026-02-28T10:00:00.000Z',
        service: DEFAULT_APP_NAME,
      },
    },
  })
  live() {
    return {
      status: 'ok',
      timestamp: new Date().toISOString(),
      service: Env.appName,
    };
  }

  /**
   * Full readiness / dependency check.
   * Probes database, SMTP, SMS gateway, FCM, and storage.
   * Returns 503 only when the database or file storage is down; optional providers
   * (email, SMS, push) are reported in the body.
   */
  @Get()
  @ApiOperation({
    summary: 'Full dependency health check',
    description:
      'Returns raw JSON (not the global `{ success, data }` envelope) so the HTTP status can be 503 when the database or file storage is down. Missing optional providers (email, SMS, push) are reported as `degraded` with HTTP 200. Use `/health/live` if you only need the standard wrapped liveness payload.',
  })
  @ApiOkResponse({
    description: 'All systems healthy',
    schema: {
      example: {
        status: 'ok',
        timestamp: '2026-02-28T10:00:00.000Z',
        uptime: 3600,
        service: DEFAULT_APP_NAME,
        environment: 'production',
        version: '0.0.1',
        checks: {
          database: { status: 'ok', latencyMs: 4 },
          smtp: { status: 'ok', latencyMs: 120 },
          sms: { status: 'ok', latencyMs: 85 },
          fcm: { status: 'ok' },
          storage: { status: 'ok', message: 'local (uploads)' },
        },
      },
    },
  })
  @ApiServiceUnavailableResponse({
    description: 'The database or file storage is down',
  })
  async check(@Res({ passthrough: false }) reply: FastifyReply): Promise<void> {
    const health = await this.healthService.getHealth();
    // Only what the API cannot run without may take it out of rotation. A
    // missing SMS gateway shows as `degraded` in the body, with HTTP 200.
    const { database, storage } = health.checks;
    const unavailable = database.status === 'down' || storage.status === 'down';
    const statusCode = unavailable
      ? HttpStatus.SERVICE_UNAVAILABLE
      : HttpStatus.OK;
    void reply.status(statusCode).send(health);
  }
}
