# TOP-DS-IMS Backend (NestJS + Prisma + Better Auth)

**Package name:** `top-ds-ims-backend` (`package.json`) — aligns with the default **`APP_NAME=top-ds-ims`** used in health payloads, logs, and OpenTelemetry (override with `APP_NAME` in `.env`). Ops and monitoring should key off `APP_NAME` / `LOKI_LABELS`, not the folder name.

TOP Driving School Information Management System API: **users**, **permissions (ABAC + authority bundles)**, **notifications**, **announcements**, **approval workflows**, and **documents** — plus **audit**, **groups**, **system settings**, **storage**, **health**, **financial**, and **structured logging**. Domain modules (enrollment, fleet, fuel, scheduling, safety) are implemented against the [Top DSIMS Specification v4.0](docs/TOP_DSIMS_Specification_v4.0.md).

[![Node](https://img.shields.io/badge/node-%3E%3D20.19.0-brightgreen)](https://nodejs.org)
[![pnpm](https://img.shields.io/badge/pnpm-8.15.5-orange)](https://pnpm.io)
[![NestJS](https://img.shields.io/badge/NestJS-10-red)](https://nestjs.com)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-blue)](https://www.typescriptlang.org)
[![Prisma](https://img.shields.io/badge/Prisma-7-2D3748)](https://www.prisma.io)

---

## Included domain modules

| Area            | Path                                              | Notes                                                                             |
| --------------- | ------------------------------------------------- | --------------------------------------------------------------------------------- |
| Auth / session  | `src/auth`                                        | Better Auth, JWT, `BetterAuthGuard`                                               |
| Users & profile | `src/modules/user`                                | Profile, preferences, address, 2FA fields                                         |
| Admin           | `src/modules/admin`                               | User management, audit-friendly admin APIs                                        |
| Groups          | `src/modules/group`                               | Named groups + membership                                                         |
| Permissions     | `src/modules/permission`, `src/permission/abac`   | Policies, custom roles, authority bundles, `PermissionGuard`, `RequirePermission` |
| Notifications   | `src/modules/notification`, `notification-sender` | In-app + email/SMS/push hooks                                                     |
| Announcements   | `src/modules/announcement`                        | Global feed, read tracking, notifies all active users                             |
| Approvals       | `src/modules/approval`                            | Workflows, stages, requests (`DOCUMENT` / `GENERIC` entity types)                 |
| Documents       | `src/modules/document`                            | Versioned files, folders (polymorphic `entityType` / `entityId`), shares          |
| Storage         | `src/modules/storage`                             | Local or S3                                                                       |
| Audit           | `src/modules/audit`                               | Audit log reads; `@Audit()` interceptor                                           |
| System settings | `src/modules/system-settings`                     | Singleton settings row                                                            |
| Health          | `src/health`                                      | Liveness / health checks                                                          |
| Logging         | `src/logger`                                      | Winston, correlation IDs                                                          |

**Global prefix:** `api/v1`  
**Swagger:** `/api/docs` (when enabled)

---

## Rate limiting (layered)

Limits are **intentionally stacked**; the strictest applicable layer wins for a given request path.

| Layer                                        | Scope                         | Default limit (per minute) | Setting                         |
| -------------------------------------------- | ----------------------------- | -------------------------- | ------------------------------- |
| **Fastify** `@fastify/rate-limit`            | Everything from one client IP | 3000                       | `GLOBAL_RATE_LIMIT_PER_IP`      |
| **Nest** `UserThrottlerGuard`                | One signed-in user            | 300                        | `API_RATE_LIMIT_PER_USER`       |
| **Nest** `UserThrottlerGuard`                | One IP without a session      | 100                        | `API_RATE_LIMIT_ANONYMOUS`      |
| **Auth** session reads                       | One session                   | 300                        | `SESSION_RATE_LIMIT_PER_MINUTE` |
| **Auth** sign-in and other credential routes | One account from one IP       | 10                         | `AUTH_RATE_LIMIT_PER_ACCOUNT`   |
| **Auth** sign-in and other credential routes | One IP, all accounts          | 60                         | `AUTH_RATE_LIMIT_PER_IP`        |

A whole office usually shares one IP, so the per-user limits are the ones that matter day to day. Behind a proxy or load balancer set `TRUST_PROXY`; otherwise every visitor appears to have the proxy's IP. Counters are kept in memory, so each running instance counts separately.

Financial **wallet** flows can apply additional limits from DB settings (`WalletRateLimitService`) — separate from HTTP throttling above.

When changing limits, update this table and keep the IP-wide limit well above the per-user limit, or document why not.

---

## Tech stack

| Layer         | Technology                                                               |
| ------------- | ------------------------------------------------------------------------ |
| Framework     | NestJS 10 on Fastify                                                     |
| ORM           | Prisma 7 (PostgreSQL), multi-file schema under `prisma/schema`           |
| Auth          | Better Auth (JWT access + refresh)                                       |
| Authorization | Authority bundles + `PermissionResolverService` + optional ABAC policies |
| Files         | Multipart uploads, versioning, optional S3                               |
| Logging       | Winston (+ optional Loki)                                                |

---

## Cleanup script (interactive template cleanup)

To strip optional domains again after you copy this repo, run:

```bash
pnpm template:cleanup
```

The script asks which features and integrations to remove, previews the changes (dry-run), and then applies them after confirmation. Use it only when preparing a new project from this template.

### Module generator (Prisma → Nest CRUD)

Scaffold a new module from an existing Prisma model (requires a scalar `id` field; composite `@@id` models are not supported):

```bash
pnpm gen:module <ModelName> [--resource=system:slug] [--plural=kebab-plural] [--dry-run] [--force]
```

Writes `src/modules/<kebab-model>/` with `controller/`, `service/`, `dto/`, wires `AppModule`, then run `pnpm lint:fix && pnpm type:check`.

---

## Getting started

### Prerequisites

- Node.js ≥ 20.19.0
- pnpm 8.15.5
- PostgreSQL

### Install & env

```bash
pnpm install
cp .env.example .env
```

### Database

```bash
# Apply migrations (initial migration ships in prisma/schema/migrations)
pnpm prisma:migrate

# Seed (super admin, permissions, authority bundles, optional demo users in non-production)
pnpm prisma:seed

# Or push without migration history (dev only)
pnpm prisma:push
```

### Deploying a new version

1. Back up the database.
2. Set the environment variables (see `.env.example`). Staging and production need `CORS_ORIGINS` (exact origins, no `*`) and, behind a proxy, `TRUST_PROXY`.
3. Apply migrations with `npx prisma migrate deploy`. Never use `prisma:migrate`, `prisma:push` or `db:reset` on a shared database.
4. `pnpm build`, then `pnpm start:prod`.
5. Check `GET /api/v1/health`.

Migration `20270101090000_production_backend_fixes` adds the email delivery columns, the one-rating-per-student-and-session rule and the new permissions. It grants those permissions itself; re-running the seed is not required.

**First super admin:** with `NODE_ENV=production`, `SUPER_ADMIN_EMAIL` and `SUPER_ADMIN_PASSWORD` set, and after `pnpm build` and the migrations, run `node dist/prisma/seed/main.js` once. It never deletes rows and never changes an existing account's password, but it does reset the starter packages, promo code, currencies, provider settings and starter lessons to their defaults, so do not run it again after editing those. With any other `NODE_ENV` it also creates demo users with public passwords. Remove `SUPER_ADMIN_PASSWORD` afterwards and create all other staff from the admin portal.

**Uploads:** with `STORAGE_TYPE=local`, mount a persistent volume at `LOCAL_UPLOAD_PATH` or files disappear on redeploy. Use `STORAGE_TYPE=s3` when running more than one instance.

### Run

```bash
pnpm start:dev
```

API: `http://localhost:3001/api/v1`

---

## Extending the scaffold

1. **New domain** — Add `prisma/schema/*.prisma`, `pnpm prisma:generate`, create `src/modules/<name>` and register in `app.module.ts`.
2. **Workspace / project** — `AuthorityBundleScope` and `CustomRoleScope` already include `WORKSPACE` / `project` enum values; wire new tables and re-enable scoped checks in `permission-resolver.service.ts` / `permission.guard.ts` as needed.
3. **Approvals** — Add enum variants in `ApprovalRequestEntityType` and implement `linkEntityApprovalRequestId` in `approval.service.ts` if entities should store `approvalRequestId`.
4. **Documents** — Folders/documents stay polymorphic; attach to your new entities via `entityType` / `entityId`.

---

## Who can create accounts

| Route                                                                                        | Caller                                  | Result                                                           |
| -------------------------------------------------------------------------------------------- | --------------------------------------- | ---------------------------------------------------------------- |
| `POST /auth/register`, `POST /auth/register/trainee`, `POST /auth/better-auth/sign-up/email` | Anyone, while `allowRegistration` is on | Student account (`TRAINEE` bundle and student profile)           |
| `POST /enrollments/walk-in`                                                                  | Registrar                               | Student account                                                  |
| `POST /admins/users`                                                                         | `ADMIN` or `SUPER_ADMIN` role           | Staff or admin account; only a super admin creates a super admin |
| `POST /practical-training/trainers` without `userId`                                         | `ADMIN` or `SUPER_ADMIN` role           | New trainer account                                              |

`POST /admins/users` takes an optional `staffRole`: `staff` (default), `registrar`, `management`, `trainer`, `theory_teacher` or `approval_officer`. It cannot be combined with an admin `role`. A trainer also needs a trainer profile: register it with the new `userId`.

Every new account starts as a student; staff access is granted afterwards by the admin route. The system role is checked as well as the permission, so a bundle or custom role cannot grant this.

---

## API response shape

Controllers typically use interceptors that wrap success payloads. Errors include `correlationId` when middleware is active.

### Health endpoints (response shape)

| Route                     | Purpose                                             | Response shape                                                                                                                                                                                                                                                                                                                                                                                 |
| ------------------------- | --------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET /api/v1/health/live` | Liveness (no I/O)                                   | Standard success envelope from `TransformInterceptor`: `{ success, data, statusCode, timestamp }` where `data` contains `status`, `timestamp`, `service`.                                                                                                                                                                                                                                      |
| `GET /api/v1/health`      | Full dependency check (DB, SMTP, SMS, FCM, storage) | **Raw JSON** on the wire: the handler uses `@Res({ passthrough: false })` and `reply.send(health)` so it can return **503** when the database or file storage is down. Missing optional providers (email, SMS, push) show as `degraded` with **200**. This route **does not** go through the global success wrapper. See [`src/health/health.controller.ts`](src/health/health.controller.ts). |

Swagger notes the full check response in `@ApiOkResponse` / `@ApiServiceUnavailableResponse`; clients and SDKs should treat `/health` as a special case.

---

## Testing

```bash
pnpm test          # unit (test/unit/**/*.spec.ts)
pnpm test:e2e      # e2e (test/e2e/**/*.e2e-spec.ts; mocks or env as per each spec)
pnpm run type:check

# Registrar and Management workflows against the built server and a real database
pnpm build
TEST_DATABASE_URL=postgresql://USER:PASSWORD@localhost:5432/topds_test pnpm test:integration
```

The integration suite writes to its database. Use a separate, migrated and seeded one; the suite refuses any database whose name does not contain `test`.

**Source control:** Keep **e2e specs** in `test/e2e/` committed with the repo. Do **not** commit files under `uploads/` (runtime uploads); only [`uploads/.gitkeep`](uploads/.gitkeep) is tracked — see `.gitignore`.

---

## Known limitations

- An admin chooses the staff role when creating an account. No endpoint changes it afterwards.
- Accounts that signed up publicly before migration `20270101120000_staff_accounts_admin_only` may still hold `STAFF`; review them.
- Email, SMS and push are only sent when their provider is configured; responses then say `SKIPPED`, and password reset answers that it is unavailable.
- Service-ready hours are not reported: no working-hours rule is defined for vehicles.
- Two-factor sign-in is not implemented.

---

## CI and infrastructure

| Path                                                                                           | Purpose                                                                                                 |
| ---------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| [`.github/workflows/ci-cd.yml`](.github/workflows/ci-cd.yml)                                   | GitHub Actions: lint, typecheck, tests, ECR image build                                                 |
| [`infrastructure/README.md`](infrastructure/README.md)                                         | Core infra + monitoring: compose files under `infrastructure/docker/docker-compose*.yml`, networks, env |
| [`infrastructure/MONITORING.md`](infrastructure/MONITORING.md)                                 | Loki, Grafana, Promtail, Prometheus, Alertmanager, Uptime Kuma                                          |
| [`infrastructure/jenkins/Jenkinsfile`](infrastructure/jenkins/Jenkinsfile)                     | Jenkins Declarative pipeline (Script Path: `infrastructure/jenkins/Jenkinsfile`)                        |
| [`infrastructure/docker/`](infrastructure/docker/)                                             | `Dockerfile`, **app-only** dev/prod/CI Compose                                                          |
| [`infrastructure/env/ci.env.example`](infrastructure/env/ci.env.example)                       | Example env vars for CI agents                                                                          |
| [`infrastructure/scripts/docker-build-local.sh`](infrastructure/scripts/docker-build-local.sh) | Local image build using the production Dockerfile                                                       |

---

## Project structure (core)

```
src/
├── auth/
├── common/           # guards, interceptors, decorators, DTOs
├── health/
├── logger/
├── permission/abac/
├── prisma/
├── modules/
│   ├── admin/
│   ├── announcement/
│   ├── approval/
│   ├── audit/
│   ├── document/
│   ├── group/
│   ├── notification/
│   ├── notification-sender/
│   ├── permission/
│   ├── storage/
│   ├── system-settings/
│   └── user/
├── utils/
└── main.ts
prisma/
├── schema/           # split Prisma models + migrations
├── seed/
└── generated/        # Prisma client (generated)
infrastructure/
├── docker/docker-compose*.yml   # core infra, monitoring, devtools, backup (run from infrastructure/)
├── monitoring_config/  # Prometheus, Grafana, Loki, Promtail, Alertmanager
├── rabbitmq_config/
├── nginx_setup/
├── docker/             # Dockerfile, app-only compose (dev, prod, CI)
├── jenkins/            # Jenkinsfile, optional K8s agent YAML
├── env/                # example env for CI
└── scripts/            # pg backup/restore, Uptime Kuma provision, docker-build-local
scripts/
└── template-cleanup.mjs # interactive cleanup for template initialization
```

Further docs: [`docs/BOOTSTRAP.md`](docs/BOOTSTRAP.md), [`docs/FINANCIAL.md`](docs/FINANCIAL.md), [`docs/BACKEND_BOILERPLATE_ASSESSMENT.md`](docs/BACKEND_BOILERPLATE_ASSESSMENT.md), [`docs/CORE_VS_OPTIONAL.md`](docs/CORE_VS_OPTIONAL.md), [`CONTRIBUTING.md`](CONTRIBUTING.md), and ADRs under [`docs/adr/`](docs/adr/).

---

## License

Private / unlicensed unless your organization assigns a license.
