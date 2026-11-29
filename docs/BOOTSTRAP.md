# Bootstrap and global cross-cutting

This document explains where HTTP-wide behavior is registered so changes do not land in the wrong layer.

## `src/main.ts` (Fastify + Nest bootstrap)

- **Env:** `Env.validateRequired()` before the app is created.
- **Sentry:** Initialized when `SENTRY_DSN` is set (`@sentry/node`).
- **Fastify plugins:** Helmet, CORS, multipart limits, static `/uploads/`, optional signed-download hook, correlation ID on `onRequest`, Better Auth raw handler + IP rate limit.
- **Nest globals:** `ValidationPipe` (whitelist, forbid non-whitelisted, transform), `PrismaExceptionFilter`, `HttpExceptionFilter`, `LoggingInterceptor`, `TransformInterceptor`.
- **Swagger:** Document builder and `SwaggerModule.setup` when allowed by environment.

## `src/app.module.ts` (root Nest module)

- **Imports:** `ConfigModule`, `ThrottlerModule`, `PrismaModule`, feature modules.
- **Global providers via tokens:** `APP_GUARD` → `BetterAuthGuard`, `ThrottlerGuard`; `APP_INTERCEPTOR` → `AuditLogInterceptor`.

## Ordering and mental model

1. **Authentication:** `BetterAuthGuard` runs as an app-wide guard; use `@Public()` for routes that must skip JWT/session checks.
2. **Throttling:** Global cap with stricter `@Throttle` on selected controllers (e.g. auth).
3. **Validation:** Global `ValidationPipe` applies to DTO-typed bodies; ensure new controllers use DTO classes where validation matters.
4. **Responses:** Most routes return data that `TransformInterceptor` wraps; exceptions include `/health` full check (manual status 200/503).
5. **Errors:** `HttpExceptionFilter` returns a stable JSON shape and logs 5xx; when Sentry is configured, 5xx are also reported with `correlationId` as a tag.

## Optional hardening

- **`PERMISSION_GUARD_STRICT`:** When `true`, `PermissionGuard` denies routes missing `@RequirePermission`. Pair with `pnpm check:permission-metadata` in CI.
- **OpenTelemetry:** Not wired by default; add HTTP + Prisma instrumentation if you need distributed traces.

## Optional: Zod env schema

`Env` in `src/utils/env.ts` uses getters and `validateRequired()` for a small required set. For stricter startup validation, you can parse `process.env` with **Zod** (already a dependency) in one schema and fail fast on shape errors; keep getters or replace them gradually.

## TypeScript `strict`

`tsconfig.json` enables most strict flags individually. Flipping `"strict": true` is a good follow-up once any remaining implicit-any / strict initialization issues are cleared.
