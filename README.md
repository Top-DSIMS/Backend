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

| Layer                                                | Scope               | Default limit                                          | Notes                                                                                                                                                                             |
| ---------------------------------------------------- | ------------------- | ------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Fastify** `@fastify/rate-limit`                    | All HTTP routes     | **300** requests / **1 minute** / client key           | First line of defense at the adapter; localhost IP allowlisted. Configured in [`src/main.ts`](src/main.ts).                                                                       |
| **Nest** `ThrottlerModule` + `ThrottlerGuard`        | Nest-handled routes | **100** requests / **60s** per named limiter (`short`) | Global cap in [`src/app.module.ts`](src/app.module.ts). [`@SkipThrottle()`](src/health/health.controller.ts) on health.                                                           |
| **Nest** `@Throttle` on `AuthController`             | Login/register/etc. | **10** requests / **60s**                              | Stricter than the global Nest limit; see [`src/auth/auth.controller.ts`](src/auth/auth.controller.ts).                                                                            |
| **Better Auth** mount (`/api/v1/auth/better-auth/*`) | Raw Fastify handler | **10** requests / **60s** / IP                         | Uses the same storage backend as Nest throttling where possible; see [`BetterAuthRateLimitService`](src/auth/better-auth-rate-limit.service.ts) and [`src/main.ts`](src/main.ts). |

Financial **wallet** flows can apply additional limits from DB settings (`WalletRateLimitService`) — separate from HTTP throttling above.

When changing limits, update this table and keep Fastify ≥ Nest global ≥ auth-specific expectations, or document why not.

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

## API response shape

Controllers typically use interceptors that wrap success payloads. Errors include `correlationId` when middleware is active.

### Health endpoints (response shape)

| Route                     | Purpose                                             | Response shape                                                                                                                                                                                                                                                                      |
| ------------------------- | --------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET /api/v1/health/live` | Liveness (no I/O)                                   | Standard success envelope from `TransformInterceptor`: `{ success, data, statusCode, timestamp }` where `data` contains `status`, `timestamp`, `service`.                                                                                                                           |
| `GET /api/v1/health`      | Full dependency check (DB, SMTP, SMS, FCM, storage) | **Raw JSON** on the wire: the handler uses `@Res({ passthrough: false })` and `reply.send(health)` so it can return **503** when degraded. This route **does not** go through the global success wrapper. See [`src/health/health.controller.ts`](src/health/health.controller.ts). |

Swagger notes the full check response in `@ApiOkResponse` / `@ApiServiceUnavailableResponse`; clients and SDKs should treat `/health` as a special case.

---

## Testing

```bash
pnpm test          # unit (test/unit/**/*.spec.ts)
pnpm test:e2e      # e2e (test/e2e/**/*.e2e-spec.ts; mocks or env as per each spec)
pnpm run type:check
```

**Source control:** Keep **e2e specs** in `test/e2e/` committed with the repo. Do **not** commit files under `uploads/` (runtime uploads); only [`uploads/.gitkeep`](uploads/.gitkeep) is tracked — see `.gitignore`.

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
