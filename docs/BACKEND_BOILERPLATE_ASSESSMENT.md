# TOP-DS-IMS Backend — Architecture Assessment

**Repository / package:** `top-ds-ims-backend` (NestJS + Fastify + Prisma + Better Auth); logical name configurable via **`APP_NAME`**.  
**Assessment date:** 2026-04-22  
**Scope:** Architectural foundation, cross-cutting platform layer, API consistency, security/auth, observability, developer experience, testing/CI.

---

## 1. High-level architecture summary

### 1.1 Stack and entrypoints

| Layer         | Choice                                                                                                                                         |
| ------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| Framework     | NestJS 10 on **Fastify** (`@nestjs/platform-fastify`)                                                                                          |
| API prefix    | **`api/v1`** (`main.ts`)                                                                                                                       |
| Data          | **Prisma** + PostgreSQL (`PrismaModule` global)                                                                                                |
| Auth          | **Better Auth** (mounted as raw Fastify handler) + **JWT/session** via global `BetterAuthGuard`                                                |
| Authorization | **Permission-based** (`PermissionGuard` + `@RequirePermission`) with **ABAC** (`AbacModule`); **role-based** islands (`RolesGuard` + `@Roles`) |
| Docs          | Swagger/OpenAPI (disabled in production unless enabled)                                                                                        |

### 1.2 Module layout

- **`src/app.module.ts`** — Root: `ConfigModule`, `ThrottlerModule`, feature modules, and **global providers** via `APP_GUARD` / `APP_INTERCEPTOR`.
- **`src/modules/*`** — Vertical slices: `user`, `admin`, `document`, `approval`, `financial`, `audit`, etc.
- **`src/common/*`** — Shared DTOs, decorators (`Public`, `RequirePermission`, `Roles`), guards, pipes, filters, interceptors, Swagger helpers.
- **`src/auth/*`** — Auth controllers, Better Auth wiring, rate limiting for auth mount.
- **`src/prisma/*`**, **`src/logger/*`**, **`src/health/*`** — Infrastructure modules.

### 1.3 Global behavior split (important for onboarding)

**Registered in `main.ts`:** Helmet, CORS, multipart limits, static `/uploads/`, optional signed-download hook, correlation ID on Fastify `onRequest`, Better Auth mount + rate limit, global `ValidationPipe`, global exception filters, `LoggingInterceptor`, `TransformInterceptor`, Swagger.

**Registered in `AppModule`:** `BetterAuthGuard` and `ThrottlerGuard` as `APP_GUARD`; `AuditLogInterceptor` as `APP_INTERCEPTOR`.

This **dual registration** is valid NestJS practice but splits “what is global” across two places — new contributors must read both files.

### 1.4 Notable architectural choices

1. **Raw Fastify route for Better Auth** — Bypasses Nest’s normal pipeline for that subtree; custom rate limiting is applied in `main.ts`.
2. **`FinancialModule` as a large aggregate** — One module registers **many** controllers and providers (`financial.module.ts`). Clear folder structure inside `financial/`, but the Nest **module boundary** is heavy.
3. **Global `PrismaModule`** — Reduces repetitive imports; trades explicitness for convenience.

```mermaid
flowchart LR
  subgraph bootstrap [Bootstrap]
    main[main.ts]
    appMod[AppModule]
  end
  subgraph globals [Global cross-cutting]
    valPipe[ValidationPipe]
    filters[Prisma + HTTP filters]
    logInt[LoggingInterceptor]
    transInt[TransformInterceptor]
    authG[BetterAuthGuard]
    throttleG[ThrottlerGuard]
    auditInt[AuditLogInterceptor]
  end
  subgraph features [Feature modules]
    mod[modules/*]
  end
  main --> appMod
  main --> valPipe
  main --> filters
  main --> logInt
  main --> transInt
  appMod --> authG
  appMod --> throttleG
  appMod --> auditInt
  appMod --> mod
```

---

## 2. Boilerplate deep dive by layer

### 2.1 Bootstrap & security defaults (`main.ts`)

**Strengths**

- **`Env.validateRequired()`** before listen — fails fast on missing critical env (e.g. DB, Better Auth secrets).
- **Shutdown hooks** enabled on the Nest app.
- **Helmet** with **stricter CSP when Swagger is off** — reduces XSS surface for API-only deployments.
- **CORS** stricter in production/staging via configured origins; dev reflects origin.
- **Multipart caps** (e.g. 100 MB / 20 files) — sensible DoS mitigation.
- **Static uploads** + optional **signed URL gate** via `onRequest` when `localUploadUrlSecret` is set.
- **Global `ValidationPipe`:** `whitelist`, `forbidNonWhitelisted`, `transform`, `enableImplicitConversion` — strong API hygiene.

**Risks / tradeoffs**

- **JWKS / auth base URL** (in `BetterAuthGuard`, not repeated here): dependency on external or misconfigured auth URL affects every protected request.
- **Signed download URLs:** security depends on secret handling, rotation, and proxy caching behavior.

### 2.2 Root module (`app.module.ts`)

- **Throttler:** global cap (100/min per `short`); auth controller uses stricter `@Throttle`.
- **Guards:** `BetterAuthGuard` + `ThrottlerGuard` — consistent “authenticated by default” model with `@Public()` escape hatch.
- **Audit:** global `AuditLogInterceptor` — good for compliance; ensure it never creates circular DI or performance hotspots on hot paths (depends on `AuditService` implementation).

### 2.3 HTTP contract: success & error envelopes

- **`TransformInterceptor`** wraps successful controller returns as `{ success: true, data, statusCode, timestamp }`.
- **Exception filters** normalize errors (with correlation ID per earlier review).

**Exception:** `HealthController.check` uses `@Res({ passthrough: false })` and `reply.send(health)` — **intentionally** skips the success wrapper to control HTTP status (200 vs 503). Clients and OpenAPI consumers must treat `/health` as a special case vs `/health/live`.

### 2.4 Authorization platform layer

**Permission model (`PermissionGuard`)**

- If **`@RequirePermission` metadata is missing**, the guard **permits** the request (debug log: “No permission metadata found. Permitting request.”).
- **Risk:** Medium — any route that applies `PermissionGuard` but forgets `@RequirePermission` may be **over-permissive**. Safer patterns for high-risk modules: class-level default permission, ESLint rule, or “deny if guard present but no meta” behind a feature flag.

**Dual RBAC**

- Most admin-style APIs: `@UseGuards(PermissionGuard)` + `@RequirePermission` (e.g. `AdminController`).
- Some areas: `RolesGuard` + `@Roles` (e.g. `GroupController` for ADMIN/SUPER_ADMIN).

**Risk:** Low–medium — teams must know which pattern applies; OpenAPI 403 text may not distinguish role vs permission failures without richer annotations.

**Swagger helper**

- `ApiStandardAuthResponses()` centralizes 401/403 descriptions for permission-guarded controllers (`standard-api-responses.decorator.ts`).
- `MeController` documents 401 only (no 403 helper) — acceptable for “me” but slightly inconsistent with other protected controllers.

### 2.5 DTOs, validation, and controller consistency

**Strong areas**

- Admin listing uses query DTOs (`ListAdminsQueryDto` + `@Query() query`).
- Group CRUD uses DTOs (`CreateGroupDto`, etc.).

**Weaker areas**

- **`AuthController`** uses **inline `@Body()` types** and `@ApiBody` schemas instead of `class-validator` DTOs — **does not benefit** from the global `ValidationPipe` the same way as DTO-based routes. Service-layer validation may exist, but the \*\*API validation story is inconsistent\*\* here.
- Some list endpoints use many loose `@Query()` parameters instead of a single query DTO (e.g. audit patterns noted in exploration) — harder to evolve and document.

### 2.6 OpenAPI / Swagger

- Tags, bearer auth, and rolling adoption of **`ApiStandardAuthResponses`** improve consistency.
- Many `@ApiOkResponse` entries are **description-only** without `type`/schema references — weaker generated SDKs and UI models than DTO-linked responses.

### 2.7 Modularity: `FinancialModule`

- **21 controllers** in one `@Module` — maintainable folders, but **heavy Nest registration** and a wide provider surface for tests and refactors.
- **Recommendation (structural):** sub-modules (`WalletModule`, `InvoiceModule`, …) re-exported from `FinancialModule`, or a **barrel module** pattern — improves lazy boundaries and test doubles.

---

## 3. Developer experience, testing, CI/CD

### 3.1 `package.json` scripts

- **pnpm** pinned; **Node >= 20.19.0**.
- Strong script set: `prisma:*`, `gen:module`, `gen:postman`, `format:check` / `format:fix`, `lint:check`, `type:check`, **`test:all`** (format + lint + types + unit + script tests).
- **Jest** coverage thresholds apply to a **curated** `collectCoverageFrom` list — good for critical paths, not a statement of whole-repo coverage.

### 3.2 TypeScript

- `tsconfig.json` enables **most strict checks** (`strictNullChecks`, `noImplicitAny`, etc.) but **not** a single `strict: true` — close to strict; worth aligning explicitly after verifying `strictPropertyInitialization` expectations.

### 3.3 CI (`.github/workflows/ci-cd.yml`)

- Runs: install, optional `pnpm audit` (non-blocking), Prisma generate, **`lint:check`**, **`tsc --noEmit`**, unit tests, script tests, e2e.
- **Gap:** CI does **not** run **`pnpm format:check`**, while `test:all` does — risk of **format drift** on PRs that skip local `test:all`.
- **Strength:** Concurrency cancel, Docker build/push to ECR, documented deploy stub with migrate container exit-code check.

### 3.4 Observability

- Winston + structured logging, correlation IDs, optional Loki — solid baseline.
- **Gap vs “full platform”:** no first-class **APM/distributed tracing** or **Sentry-class error tracking** wired in app code (as of this review).

---

## 4. Scorecard (1–10) and weighted overall

| Category                                   | Score   | Weight | Weighted |
| ------------------------------------------ | ------- | ------ | -------- |
| Architecture & modularity                  | **7.5** | 20%    | 1.50     |
| Security / auth baseline                   | **8.0** | 20%    | 1.60     |
| API consistency (DTOs, Swagger, envelopes) | **6.5** | 15%    | 0.98     |
| Error handling & observability             | **7.5** | 15%    | 1.13     |
| Developer experience & maintainability     | **8.0** | 15%    | 1.20     |
| Testing & CI/CD robustness                 | **7.0** | 15%    | 1.05     |

**Weighted overall: ~7.4 / 10** (rounded to one decimal)

### 4.1 Category rationale (short)

- **Architecture (7.5):** Production-grade bootstrap and clear `modules/` layout; deductions for split global wiring and monolithic `FinancialModule`.
- **Security / auth (8.0):** Helmet, CORS discipline, throttling, global auth with `@Public`, upload limits, signed downloads optional; deductions for raw auth surface, permission-guard “allow without meta,” and env-dependent auth URL/JWKS coupling.
- **API consistency (6.5):** Strong global validation and response transform; auth inline bodies, health bypass, and shallow Swagger response types hurt consistency.
- **Error handling & observability (7.5):** Central filters + correlation IDs + logging; no APM/Sentry in scope.
- **DevEx (8.0):** README, Postman generation, generators, Husky, rich scripts; minor friction from CI vs `test:all` mismatch.
- **Testing & CI (7.0):** Multiple test layers and coverage gates on critical files; e2e described as minimal elsewhere; audit soft-fail.

---

## 5. Risk register (weakness → impact)

| Issue                                                 | Risk                                           | Mitigation                                                                |
| ----------------------------------------------------- | ---------------------------------------------- | ------------------------------------------------------------------------- |
| `PermissionGuard` allows when no `@RequirePermission` | Unauthorized access if mis-decorated           | Default-deny mode in staging; lint rule; class-level `@RequirePermission` |
| Auth routes without class-validator DTOs              | Invalid input / inconsistency with rest of API | Introduce DTOs + `class-validator` for register/login/refresh             |
| CI skips `format:check`                               | Style drift, noisy PRs                         | Add `pnpm format:check` to CI job                                         |
| Large `FinancialModule`                               | Slower onboarding, heavier tests               | Split into sub-modules                                                    |
| Dual global registration (`main` vs `AppModule`)      | Missed globals when changing bootstrap         | Short internal doc or consolidate where possible                          |
| Health response bypasses transform                    | Client/SDK special case                        | Document in README + OpenAPI note                                         |

---

## 6. Improvement roadmap

### 6.1 Quick wins (days)

1. Add **`pnpm format:check`** to the CI `ci` job (align with `test:all`).
2. Document **`/health` vs `/health/live`** response shapes in README / Swagger descriptions.
3. Add **DTOs + validators** for `AuthController` bodies; keep existing `@ApiBody` in sync or generate from DTOs.
4. Tighten **`PermissionGuard`** for selected controllers (e.g. `forbidMissingPermissionMetadata: true` via reflector/config) or add a **custom ESLint** check for `@UseGuards(PermissionGuard)` without `@RequirePermission`.

### 6.2 Medium term (weeks)

1. Refactor **`FinancialModule`** into composable sub-modules.
2. Enrich **`@ApiOkResponse`** with `type` references to response DTOs for high-traffic endpoints first.
3. Add **error tracking** (e.g. Sentry) with release/env tags mapped to correlation ID.
4. Expand **e2e** beyond health for auth + one critical business flow.

### 6.3 Structural (optional, longer horizon)

1. **OpenTelemetry** for HTTP + Prisma spans.
2. Consolidate or document **global cross-cutting** registration strategy (`main` vs `APP_*`).
3. Consider **zod/joi** (Zod is already a dependency) for a single **env schema** at startup, complementing `Env.validateRequired()`.

---

## 7. Conclusion

This backend is **a solid NestJS platform foundation**: Fastify-first bootstrap, deliberate security headers, strict validation defaults, global auth, structured logging, Prisma error handling, and strong operational scripts/README/CI/CD. The main gaps are **API-layer consistency** (auth DTOs, some query modeling, Swagger response typing), **authorization foot-guns** (`PermissionGuard` without metadata), **CI vs local quality gate parity** (format), and **modular weight** of the financial domain. **Overall weighted rating: ~7.4/10** with a clear path to **8+** via the quick wins and permission hardening.
