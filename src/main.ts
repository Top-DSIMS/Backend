import 'dotenv/config';

import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import {
  FastifyAdapter,
  NestFastifyApplication,
} from '@nestjs/platform-fastify';
import { WINSTON_MODULE_NEST_PROVIDER } from 'nest-winston';
import { AppModule } from './app.module';
import { AUTH_INSTANCE } from './auth/auth.config';
import { BetterAuthRateLimitService } from './auth/better-auth-rate-limit.service';
import { HttpExceptionFilter } from './common/filters/http-exception.filter';
import { PrismaExceptionFilter } from './common/filters/prisma-exception.filter';
import { LoggingInterceptor } from './common/interceptors/logging.interceptor';
import { TransformInterceptor } from './common/interceptors/transform.interceptor';
import {
  enforceIdempotency,
  releaseIdempotencyOnFailure,
} from './common/middleware/idempotency.middleware';
import { correlationIdMiddleware } from './logger/correlation-id.middleware';
import { LoggerService } from './logger/logger.service';
import { localUploadRequestAllowed } from './modules/storage/local-upload-url.util';
import { shutdownOtel, startOtelIfEnabled } from './observability/otel';
import { setupSwagger } from './swagger/setup-swagger';
import { Env } from './utils/env';

const BETTER_AUTH_MOUNT_PATH = '/api/v1/auth/better-auth';

async function bootstrap() {
  Env.validateRequired();
  await startOtelIfEnabled();

  if (Env.sentryDsn) {
    const Sentry = await import('@sentry/node');
    Sentry.init({
      dsn: Env.sentryDsn,
      environment: Env.sentryEnvironment,
      tracesSampleRate: Env.sentryTracesSampleRate,
      release: Env.sentryRelease || undefined,
      beforeSend(event) {
        if (event.request?.headers) {
          delete event.request.headers.authorization;
          delete event.request.headers.cookie;
        }
        return event;
      },
    });
  }

  const app = await NestFactory.create<NestFastifyApplication>(
    AppModule,
    new FastifyAdapter({ logger: false, trustProxy: Env.trustProxy }),
  );

  app.enableShutdownHooks();

  app.useLogger(app.get(WINSTON_MODULE_NEST_PROVIDER));
  app.setGlobalPrefix('api/v1');

  const isProduction = Env.nodeEnv === 'production';
  const swaggerAllowed = !isProduction || Env.swaggerEnabled;

  // ── Security headers ───────────────────────────────────────────────────────
  // Relaxed CSP (inline scripts/styles) only when Swagger UI is mounted; otherwise omit
  // unsafe-inline to reduce XSS blast radius for the API surface.
  const cspDirectivesRelaxed = {
    defaultSrc: ["'self'"],
    scriptSrc: ["'self'", "'unsafe-inline'"],
    styleSrc: ["'self'", "'unsafe-inline'"],
    imgSrc: ["'self'", 'data:'],
  };
  const cspDirectivesStrict = {
    defaultSrc: ["'self'"],
    scriptSrc: ["'self'"],
    styleSrc: ["'self'"],
    imgSrc: ["'self'", 'data:'],
  };
  await app.register(
    // eslint-disable-next-line @typescript-eslint/no-require-imports, @typescript-eslint/no-var-requires
    require('@fastify/helmet'),
    {
      contentSecurityPolicy: {
        directives: swaggerAllowed ? cspDirectivesRelaxed : cspDirectivesStrict,
      },
      crossOriginEmbedderPolicy: false,
      referrerPolicy: { policy: 'no-referrer' },
      permissionsPolicy: {
        camera: [],
        microphone: [],
        geolocation: [],
      },
    },
  );

  // Per-IP flood ceiling only: portal users share their proxy's IP, so fair-use limits
  // live in UserThrottlerGuard / BetterAuthRateLimitService (README "Rate limiting").
  await app.register(
    // eslint-disable-next-line @typescript-eslint/no-require-imports, @typescript-eslint/no-var-requires
    require('@fastify/rate-limit'),
    {
      max: Env.globalRateLimitPerIp,
      timeWindow: '1 minute',
      allowList: (_req: unknown, key: string) => key === '127.0.0.1',
    },
  );

  // ── CORS ──────────────────────────────────────────────────────────────────
  const useStrictCors =
    Env.nodeEnv === 'production' || Env.nodeEnv === 'staging';
  const corsOrigin = useStrictCors ? Env.corsOrigins : true; // reflect request origin in development
  await app.register(
    // eslint-disable-next-line @typescript-eslint/no-require-imports, @typescript-eslint/no-var-requires
    require('@fastify/cors'),
    {
      origin: corsOrigin,
      credentials: true,
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: [
        'Content-Type',
        'Authorization',
        'X-Correlation-ID',
        'Idempotency-Key',
        'Stripe-Signature',
        'Chapa-Signature',
      ],
    },
  );

  // ── Multipart (file uploads) ───────────────────────────────────────────────
  await app.register(
    // eslint-disable-next-line @typescript-eslint/no-require-imports, @typescript-eslint/no-var-requires
    require('@fastify/multipart'),
    {
      limits: {
        fileSize: 100 * 1024 * 1024, // 100 MB per file
        files: 20, // max 20 files per request
      },
    },
  );

  // ── Static files (local storage) ──────────────────────────────────────────
  await app.register(
    // eslint-disable-next-line @typescript-eslint/no-require-imports, @typescript-eslint/no-var-requires
    require('@fastify/static'),
    {
      // eslint-disable-next-line @typescript-eslint/no-require-imports, @typescript-eslint/no-var-requires
      root: require('path').resolve(process.cwd(), Env.localUploadPath),
      prefix: '/uploads/',
      decorateReply: false,
    },
  );

  const fastify = app.getHttpAdapter().getInstance();

  const uploadUrlSecret = Env.localUploadUrlSecret;
  if (uploadUrlSecret) {
    fastify.addHook('onRequest', (req, reply, done) => {
      const rawUrl = req.raw.url ?? '';
      const method = req.raw.method ?? 'GET';
      if (!localUploadRequestAllowed(method, rawUrl, uploadUrlSecret)) {
        void reply.code(403).send({
          success: false,
          statusCode: 403,
          message: 'Invalid or expired download link',
          error: 'Forbidden',
        });
        return;
      }
      done();
    });
  }

  fastify.addHook('onRequest', (req, reply, done) => {
    (req as { _auditStartTime?: number })._auditStartTime = Date.now();
    correlationIdMiddleware(req.raw, reply.raw, done);
  });

  fastify.addHook('onRequest', async (req, reply) => {
    const allowed = await enforceIdempotency(req as any, reply as any);
    if (!allowed) return reply;
  });
  fastify.addHook('onResponse', async (req, reply) => {
    await releaseIdempotencyOnFailure(req as any, reply.statusCode);
  });

  const auth = app.get(AUTH_INSTANCE);
  const betterAuthRateLimit = app.get(BetterAuthRateLimitService);
  fastify.all(`${BETTER_AUTH_MOUNT_PATH}/*`, async (req, reply) => {
    const limited = await betterAuthRateLimit.isRateLimited({
      ip: req.ip,
      url: req.url,
      headers: req.headers,
      body: req.body,
    });
    if (limited) {
      void reply.status(429).header('Retry-After', '60').send({
        success: false,
        statusCode: 429,
        message: 'Too many authentication requests',
        error: 'Too Many Requests',
      });
      return;
    }
    try {
      const host = req.headers.host ?? 'localhost:3001';
      const url = `http://${host}${req.url}`;
      const headers = new Headers();
      for (const [key, value] of Object.entries(req.headers)) {
        if (value === undefined || value === '') continue;
        headers.set(
          key,
          Array.isArray(value) ? value.join(', ') : String(value),
        );
      }
      const method = req.method.toUpperCase();
      const hasBody = method !== 'GET' && method !== 'HEAD';
      const body = hasBody
        ? typeof req.body === 'string'
          ? req.body
          : JSON.stringify(req.body ?? {})
        : undefined;
      const response = await auth.handler(
        new Request(url, { method, headers, body }),
      );
      void reply.status(response.status);
      response.headers.forEach((value: string, key: string) => {
        if (key.toLowerCase() === 'set-cookie') return;
        void reply.header(key, value);
      });
      const setCookies = response.headers.getSetCookie?.() ?? [];
      for (const cookie of setCookies) {
        void reply.header('set-cookie', cookie);
      }
      return reply.send(await response.text());
    } catch (error) {
      const logger = app.get(LoggerService);
      logger.error(
        `Better Auth handler failed: ${
          error instanceof Error
            ? (error.stack ?? error.message)
            : String(error)
        }`,
      );
      return reply.status(500).send({
        success: false,
        statusCode: 500,
        message: 'Authentication handler failed',
      });
    }
  });

  const logger = app.get(LoggerService);

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      transformOptions: { enableImplicitConversion: true },
    }),
  );

  app.useGlobalFilters(
    new PrismaExceptionFilter(logger),
    new HttpExceptionFilter(logger),
  );

  app.useGlobalInterceptors(
    new LoggingInterceptor(logger),
    new TransformInterceptor(),
  );

  if (swaggerAllowed) {
    setupSwagger(app);
  }

  const port = Env.port;
  await app.listen(port, '0.0.0.0');

  logger.log(`Application listening on port ${port}`, 'Bootstrap');

  logger.log(`Server URL: http://localhost:${port}/api/v1`, 'Bootstrap');
  if (swaggerAllowed) {
    logger.log(`Swagger URL: http://localhost:${port}/api/docs`, 'Bootstrap');
  } else {
    logger.log('Swagger UI disabled (production)', 'Bootstrap');
  }
}

// Catch any error that escapes the bootstrap async function and print it
// clearly before exiting, so watch-mode restarts don't silently swallow crashes.
process.on('unhandledRejection', (reason: unknown) => {
  console.error(
    '\n[FATAL] Unhandled promise rejection — server did not start:',
  );
  console.error(reason);
  process.exit(1);
});

process.on('uncaughtException', (err: Error) => {
  console.error('\n[FATAL] Uncaught exception — server did not start:');
  console.error(err);
  process.exit(1);
});

bootstrap().catch((err: unknown) => {
  console.error('\n[FATAL] Bootstrap failed — server did not start:');
  console.error(err);
  void shutdownOtel();
  process.exit(1);
});
