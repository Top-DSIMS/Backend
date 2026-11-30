# MoWSA Sync Pro – Logging

This document explains the logging stack, how it’s configured per environment, and how to use it in the app.

---

## Stack overview

| Component                     | Role                                                                                                  |
| ----------------------------- | ----------------------------------------------------------------------------------------------------- |
| **Winston**                   | Main application logger: levels, formats, multiple transports (console, file, Loki).                  |
| **nest-winston**              | Integrates Winston with NestJS (injection, Nest’s default logger).                                    |
| **LoggingInterceptor**        | HTTP request logging: logs request start and completion with duration into `LoggerService` / Winston. |
| **winston-daily-rotate-file** | Writes logs to daily rotating files (staging/production).                                             |
| **winston-loki**              | Sends logs to Grafana Loki in production for centralized querying.                                    |

---

## Environment strategy

Logging behavior is driven by `NODE_ENV` and optional env vars:

| Environment     | Console       | File (rotate) | Loki                    |
| --------------- | ------------- | ------------- | ----------------------- |
| **development** | ✅ (readable) | ❌            | ❌                      |
| **staging**     | ✅ (JSON)     | ✅            | ❌                      |
| **production**  | ✅ (JSON)     | ✅            | ✅ (if `LOKI_HOST` set) |

- **Dev**: Quick to read in the terminal; no files, no Loki.
- **Staging**: JSON everywhere; files for debugging and audits.
- **Production**: Same as staging plus Loki for central search/traces (when `LOKI_HOST` is set).

---

## Environment variables (`.env`)

Define these in `TOP-DS-IMS-backend/.env`:

| Variable      | Description                                                        | Example                              |
| ------------- | ------------------------------------------------------------------ | ------------------------------------ |
| `NODE_ENV`    | `development`, `staging`, or `production`                          | `development`                        |
| `LOG_LEVEL`   | Minimum level: `error`, `warn`, `info`, `http`, `verbose`, `debug` | `debug`                              |
| `LOG_DIR`     | Directory for rotated log files (staging/prod)                     | `./logs`                             |
| `LOKI_HOST`   | Loki push URL (production only); empty = no Loki                   | `http://loki:3100`                   |
| `LOKI_LABELS` | Comma-separated labels for Loki (e.g. `app=top-ds-ims-backend`)       | `app=top-ds-ims-backend,env=production` |

- If `LOG_LEVEL` is unset, default is `debug` in development and `info` in staging/production.
- `LOKI_HOST` is only read when `NODE_ENV=production`; leave it empty to disable Loki.

---

## How it’s wired

1. **LoggerModule**
   - Configures Winston via `getWinstonOptions()` (from `src/logger/winston.config.ts`).
   - Registers the Winston instance with Nest (nest-winston).
   - Provides **LoggerService** for injection.

2. **main.ts**
   - Sets Nest’s default logger to Winston (`WINSTON_MODULE_NEST_PROVIDER`) so framework messages use the same pipeline.
   - Registers a Fastify `onRequest` hook that runs **correlation ID** middleware (`correlation-id.middleware.ts`) so every request has an ID in AsyncLocalStorage.
   - Registers global **LoggingInterceptor**, which logs each request’s method, path, status, and duration via `LoggerService`.

3. **Correlation ID**
   - Middleware reads `X-Correlation-ID` from the request or generates a UUID.
   - Stores it in AsyncLocalStorage and sets `X-Correlation-ID` on the response.
   - **LoggerService** reads this ID and adds it to log metadata so you can trace all logs for one request (e.g. in Loki).

4. **Winston config** (`winston.config.ts`)
   - Builds transports by `NODE_ENV`: console always; file in staging/prod; Loki in prod when `LOKI_HOST` is set.
   - Uses human-readable format in dev and JSON in staging/production.

---

## Using the logger in the app

Inject **LoggerService** anywhere (controllers, services, etc.):

```ts
import { LoggerService } from './logger/logger.service';

@Injectable()
export class SomeService {
  constructor(private readonly logger: LoggerService) {}

  doSomething() {
    this.logger.log('Doing something', 'SomeService');
    this.logger.debug('Detail', 'SomeService');
    this.logger.warn('Careful', 'SomeService');
    this.logger.error('Failed', stackTrace, 'SomeService');
    this.logger.logWithMeta('info', 'Event', {
      userId: '123',
      action: 'login',
    });
  }
}
```

- **Second parameter** on `log`/`warn`/`debug`/`verbose` is an optional **context** string (e.g. class name).
- **error(message, trace?, context?)** – use the second argument for stack trace when you have it.
- **logWithMeta(level, message, meta)** – use for structured fields (they appear in JSON and in Loki).

All logs automatically include **correlationId** when the code runs during an HTTP request (because of AsyncLocalStorage).

---

## Files reference

| File                                             | Purpose                                                      |
| ------------------------------------------------ | ------------------------------------------------------------ |
| `src/logger/winston.config.ts`                   | Builds Winston options (transports, format, level) from env. |
| `src/logger/async-context.ts`                    | AsyncLocalStorage for request-scoped correlation ID.         |
| `src/logger/correlation-id.middleware.ts`        | Sets/forwards correlation ID on each request.                |
| `src/logger/logger.service.ts`                   | Injectable logger that adds correlation ID to every log.     |
| `src/common/interceptors/logging.interceptor.ts` | Logs HTTP requests (start + completion + duration).          |
| `src/logger/logger.module.ts`                    | Nest module: WinstonModule + LoggerService.                  |

---

## Testing the setup

1. Set in `.env`:  
   `NODE_ENV=development`, `LOG_LEVEL=debug`.
2. Start the app:  
   `pnpm start:dev`
3. In another terminal:  
   `curl -i http://localhost:3001/api/v1/health/live`
4. You should see:
   - Console: Nest bootstrap messages, request log lines from `LoggingInterceptor`, and `X-Correlation-ID` on the response.
5. To test file + JSON (no Loki): set `NODE_ENV=staging`, restart, hit the app; check `./logs/TOP-DS-IMS-YYYY-MM-DD.log` for JSON lines with `correlationId`.

---

## Best practices (recap)

- Use **JSON format** in staging/production for parsing and Loki.
- Use **correlation ID** on every request and in every log line for tracing.
- Control verbosity with **LOG_LEVEL** (e.g. `info` in prod, `debug` in dev).
- Use **LoggerService** (not `console.log`) so logs go through Winston and get correlation ID and rotation/Loki.

---

## Troubleshooting

- **Winston "format undefined"**: The project uses `import * as winston from 'winston'` so that `winston.format` and `winston.transports` are available (default import can be the pre-created logger only).
- **Correlation ID missing in logs**: Ensure the correlation ID middleware runs on each request (see `main.ts` Fastify hook), and that you are logging inside an HTTP request (not during bootstrap).
