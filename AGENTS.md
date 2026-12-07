# AGENTS.md — Backend

Instructions for **all** AI coding agents (Claude Code, Codex, Cursor, Copilot, Gemini, etc.) working inside this **Backend** directory.

This file governs the NestJS API in this repository. It does not govern the Frontend, Mobile, or any other repo in the wider project.

---

## 1. Required reading before you start

1. **Read this `AGENTS.md` in full before starting any backend task.** Re-read it if the task changes direction.
2. **Read the shared work log at [`docs/agent-work-log.md`](docs/agent-work-log.md) before making changes.** It records what previous developers and agents changed, what is blocked, and what other teams are waiting on. Do not start work that duplicates or conflicts with an existing entry.
3. Read the documents relevant to your area before editing:
   - [`README.md`](README.md) — stack, modules, rate limits, project structure.
   - [`CONTRIBUTING.md`](CONTRIBUTING.md) — setup, validation commands, commit convention.
   - [`docs/BOOTSTRAP.md`](docs/BOOTSTRAP.md) — where HTTP-wide behavior is registered (`main.ts`, `app.module.ts`, global guards/interceptors/pipes).
   - [`prisma/PRISMA.md`](prisma/PRISMA.md) — multi-file Prisma schema workflow.
   - [`docs/TOP_DSIMS_Specification_v4.0.md`](docs/TOP_DSIMS_Specification_v4.0.md) — domain requirements.
   - [`docs/adr/`](docs/adr/) — accepted architecture decisions.
   - [`.github/SECRETS.md`](.github/SECRETS.md) — secret handling.
   - [`docs/local-database.md`](docs/local-database.md) — local PostgreSQL setup.

> **Path note:** in this checkout the Backend directory is the repository root, so the shared log is `docs/agent-work-log.md`. If the Backend is nested inside a larger monorepo, the same shared log is at the repository root: `../docs/agent-work-log.md` relative to this file. Use whichever path exists; never create a second work log.

If this file and an existing, deliberate project convention disagree, follow the existing convention and note the discrepancy in your work-log entry rather than changing project-wide behavior unasked.

---

## 2. Scope and boundaries

- Work **only inside the Backend directory** unless the user explicitly asks otherwise.
- Do not modify Frontend, Mobile, infrastructure owned by other teams, or the monorepo root — except to **append** to the shared `docs/agent-work-log.md` as described below.
- Do not create new documentation files unless the task requires them. This `AGENTS.md` is the single agent-instructions file for the Backend; do not add `CLAUDE.md`, `.cursorrules`, `copilot-instructions.md`, or similar duplicates.
- Do not rename, relocate, or "tidy" existing docs, ADRs, or log entries.
- Do not run destructive or hard-to-undo commands (database resets, force pushes, deploys, mass deletions) unless the user explicitly asks for them.

---

## 3. Project shape

- **Framework:** NestJS 10 on Fastify, TypeScript, global prefix `api/v1`.
- **ORM/DB:** Prisma 7 + PostgreSQL. Schema is split across [`prisma/schema/*.prisma`](prisma/schema); the client is generated into `prisma/generated/`.
- **Auth:** Better Auth (`src/auth`), global `BetterAuthGuard`; `@Public()` opts a route out.
- **Authorization:** authority bundles + `PermissionGuard` + `@RequirePermission`; optional ABAC policies.
- **Files:** `src/main.ts` (bootstrap), `src/app.module.ts` (module registration), `src/common/` (guards, interceptors, decorators, pipes, filters, DTOs), `src/modules/<domain>/`, `prisma/seed/`, `test/unit/` and `test/e2e/`.

---

## 4. Architecture and conventions to follow

Follow what the code already does. Do not introduce a parallel pattern for an existing concern.

### Modules and layering

- One folder per domain under `src/modules/<kebab-case>/`, with `<domain>.module.ts`, controllers, services, and `dto/` subfolders. Larger domains split into subfolders (see `src/modules/learning/` and `src/modules/financial/`).
- **Prefer the generator for new CRUD modules:** `pnpm gen:module <ModelName> [--resource=<resource>]`, then register the module in `src/app.module.ts`.
- Controllers stay thin: routing, decorators, guards, Swagger metadata, and delegation. Business logic and Prisma access live in services.
- Inject the shared `PrismaService` (`src/prisma/prisma.service`) and use `this.prisma.client`. Do not construct a new `PrismaClient` per module.
- Import shared code through the existing TypeScript path aliases (`@common/*`, `@modules/*`, `@utils/*`, `@generated-client`, …) or the relative-import style already used by the surrounding files. Do not mix styles within one file.
- Register global-level behavior only in `src/main.ts` / `src/app.module.ts`, never inside a feature module.

### DTOs, validation, and API shape

- Every request body/query uses a DTO class with `class-validator` decorators and `@ApiProperty` / `@ApiPropertyOptional` for OpenAPI. The global `ValidationPipe` is whitelist + forbid-non-whitelisted + transform, so undocumented fields are rejected.
- Keep list endpoints consistent with the existing convention: `limit` (default 20, max 100), `offset`, optional `search`/`filters`, returning `{ data, total, limit, offset }` where the surrounding module does.
- Use the established success envelope from `TransformInterceptor`; throw Nest HTTP exceptions (`NotFoundException`, `ConflictException`, `ForbiddenException`, …) and let the global filters format errors. Do not hand-roll response wrappers.
- Use `ParseUuidPipe` for UUID route params.
- Document new endpoints (`@ApiTags`, `@ApiOperation`, response decorators) and regenerate API artifacts when the task calls for it: `pnpm gen:openapi`, `pnpm gen:postman`.

### AuthN / AuthZ and audit

- Protected routes must declare `@RequirePermission({ resource, action })` and be covered by `PermissionGuard`. Keep permission resource/action names consistent with the existing constants (for example `src/modules/learning/shared/learning.constants.ts`).
- New resources/permissions must be added to the seed files in `prisma/seed/` and granted to the appropriate authority bundles; do not assume a permission exists just because the code references it.
- Run `pnpm check:permission-metadata` after touching guarded routes. If `PERMISSION_GUARD_STRICT` is enabled, missing metadata is a denial, not a warning.
- Use `@Audit(...)` on state-changing operations, matching the surrounding controller.
- Resolve the acting user from the authenticated session (`@AuthUser()`), never from a client-supplied user ID, for authorization decisions.

### Data and Prisma

- Follow the multi-file schema layout: add or extend the domain `.prisma` file under `prisma/schema/`, then run `pnpm prisma:generate`.
- **Never edit an already-applied migration.** Create a new migration with `pnpm prisma:migrate` (or a new timestamped migration directory) and describe the change in the work log.
- Reuse existing models and enums before adding tables. Do not duplicate entities that already exist in another domain file.
- Preserve existing soft-delete (`deletedAt`) and reference-ID conventions (`generateReferenceId`) where the surrounding model uses them.
- Use transactions (`this.prisma.client.$transaction`) for multi-step writes.
- Seed changes must stay idempotent, like the existing seed scripts, and must not include real secrets or production data.

### Security and secrets

- **Never expose secrets or credentials** in code, logs, docs, tests, fixtures, commit messages, error output, or chat. This includes `.env` values, tokens, passwords, API keys, database URLs with credentials, and private keys.
- Never read, print, copy, or commit `.env` files. If a value is needed, ask the user to set it and read it from `process.env` through the existing env validation (`src/config/env.schema.ts`, `src/utils/env.ts`).
- Do not log request bodies or headers that may contain credentials. Do not weaken auth, guards, CORS, rate limits, or validation to make a task pass.
- Never commit runtime artifacts (`uploads/`, `dist/`, coverage, logs) or the local database cluster (`.pgdata/`).

---

## 5. Testing and verification

Use the repository's pnpm scripts. Do not report a check as passing unless you actually ran it and saw it pass.

- Format: `pnpm format:check` (fix with `pnpm format:fix`)
- Lint: `pnpm lint:check` (fix with `pnpm lint:fix`)
- Types: `pnpm type:check`
- Unit tests: `pnpm test` (files in `test/unit/**/*.spec.ts`; config `test/jest-unit.json`)
- E2E tests: `pnpm test:e2e` (files in `test/e2e/**/*.e2e-spec.ts`; config `test/jest-e2e.json`)
- Permission metadata: `pnpm check:permission-metadata`
- Everything: `pnpm test:all`

Rules:

- Add or update unit tests for changed business logic and e2e coverage for new/changed authorization and request validation, matching the existing spec style.
- New e2e specs belong in `test/e2e/` and must be committed.
- Fix the cause of a failing check. Do not skip tests, weaken assertions, or add lint/type suppressions to force a green result.
- If a check cannot run (missing database, missing env var, missing tool), say so explicitly and record it in the work log. Never present an unrun check as passing.
- If you touch the database layer, verify against a real PostgreSQL when one is available (see `docs/local-database.md`); otherwise state that migrations/seed were not exercised.

---

## 6. Update the shared work log after meaningful work

After completing a meaningful task (feature, fix, schema/migration, seed change, verification pass, environment change), **append** a new entry to [`docs/agent-work-log.md`](docs/agent-work-log.md).

- **Append only.** Add a new `## <YYYY-MM-DD> — <short title>` section at the end. Never delete, reorder, rewrite, or "clean up" previous developers' entries. Existing text is immutable history.
- One entry per task/agent. Do not merge your entry into someone else's.
- Use the established entry format already used in the file:

```markdown
## YYYY-MM-DD — Short title

- **Team/module:** <domain> — `src/modules/<domain>`
- **Developer:** <name or "agent">
- **Jira:** <ticket or N/A>
- **Agent/task:** <one-line description>

### Summary of changes

- ...

### Files created or modified

- ...

### API / interface changes

- New/changed/removed endpoints, DTO shapes, breaking changes (or "None").

### Database changes

- Models, migrations, seeds, permission resources/grants (or "None").

### Tests executed and results

- Exact commands and actual outcomes. Note anything that did not run and why.

### Outstanding issues / blockers

- ...

### Integration notes for other teams

- **Frontend:** ...
- **DevOps/data:** ...
```

Record at minimum: **files changed**, **API/interface changes**, **database changes**, **tests run and results**, **blockers**, and **integration notes** for Frontend/Mobile/DevOps/other backend teams. Explicitly state "None" for sections that do not apply.

Do not put secrets, tokens, passwords, or credential values in the log.

---

## 7. Before you finish

- Confirm every changed file is inside the Backend directory and is intentional.
- Re-run the checks affected by your change and inspect the output.
- Confirm the work-log entry is appended (not rewritten) and covers the six required areas.
- Report exactly what you changed, what you verified, and what you could not verify.
