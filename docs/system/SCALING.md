# Scaling the TOP-DS-IMS backend

This document summarizes how to scale horizontally, tune PostgreSQL connections, and evolve rate limiting beyond a single Node process.

## PostgreSQL connection pool

Each API replica opens a pool (`pg` via `@prisma/adapter-pg`). Defaults are controlled by:

| Variable                        | Default | Purpose                                   |
| ------------------------------- | ------- | ----------------------------------------- |
| `DB_POOL_MAX`                   | `10`    | Max connections per replica               |
| `DB_POOL_IDLE_TIMEOUT_MS`       | `30000` | Close idle clients after this many ms     |
| `DB_POOL_CONNECTION_TIMEOUT_MS` | `5000`  | Fail fast when no connection is available |

Rule of thumb:

```text
replicas × DB_POOL_MAX < PostgreSQL max_connections − headroom
```

Leave headroom for migrations, admin consoles, and replicas of other services sharing the same database.

## Stateless API

- Prefer **JWT / bearer** flows (already supported) so load balancers do not need sticky sessions.
- **Better Auth** routes on this server share the same throttler **storage** as Nest routes when using `BetterAuthRateLimitService` (see `src/auth/better-auth-rate-limit.service.ts`). Replace the default in-memory store with a Redis-backed `ThrottlerStorage` implementation from `@nestjs/throttler` when you run multiple API instances.

## File uploads

- For multiple API nodes, use **`STORAGE_TYPE=s3`** so files are not written only to local disk on one machine.
- Local `uploads/` volume is appropriate for single-node development only.

## Rate limiting

- Global HTTP throttling uses `@nestjs/throttler` (`ThrottlerGuard`).
- Better Auth’s raw Fastify mount uses the **same** `ThrottlerStorage` via `BetterAuthRateLimitService`.
- To coordinate limits across replicas, provide a custom `ThrottlerStorage` in `ThrottlerModule.forRootAsync` (e.g. Redis). No code changes are required in `BetterAuthRateLimitService` beyond Nest DI configuration.

## Nest `BetterAuthRateGuard`

`src/auth/better-auth-rate.guard.ts` extends `ThrottlerGuard` for parity with the Nest pipeline. If Better Auth traffic is later proxied through Nest controllers, you can apply this guard there while keeping the same storage backend.

## TypeScript strictness

`tsconfig.json` enables `strictFunctionTypes`, `strictNullChecks`, `noImplicitAny`, `noImplicitThis`, `useUnknownInCatchVariables`, and related flags. `strictPropertyInitialization` is **not** enabled: NestJS DTOs and many domain classes rely on runtime population via `class-validator` / decorators rather than constructor assignment. Migrating DTOs to `property!: type` is optional if you want to turn it on later.
