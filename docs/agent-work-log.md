# Agent Work Log

> Shared log for all project teams and AI coding agents.
> Append a new dated entry after each meaningful task. Never delete or rewrite previous entries.

---

## 2026-12-02 — Learning (LMS) backend foundation

- **Team/module:** Learning (LMS) — `src/modules/learning`
- **Developer:** Ruth Seifu
- **Jira:** EPIC-04 / STORY-04-01-BE (Sprint 2)
- **Agent/task:** Implement the thin LMS backend: courses, modules, lessons, and trainee progress.

### Summary of changes

- Added a NestJS `LearningModule` with four controllers/services:
  courses (CRUD + publish/unpublish), modules (create/list/update), lessons (create/list/read/update),
  and progress (start/complete/list/course completion/staff view).
- Reused the existing Prisma LMS models (`Course`, `Module`, `Lesson`, `LessonProgress`) without schema changes.
  The tables already exist in migration `20261130120000_dsims_domain`.
- Added permission resources `learning:courses`, `learning:content`, `learning:progress` and granted them to
  `PLATFORM_ADMIN`, `STAFF`, `TRAINEE`, and `REGISTRAR` authority bundles (plus administrator/manager/member/viewer
  custom roles where appropriate).
- Trainee-visible reads are limited to `PUBLISHED` course → module → lesson content.
- Progress is keyed by the authenticated session's `TraineeProfile`; the unique `(lessonId, traineeProfileId)`
  constraint makes start/complete idempotent. Course completion percentages count published lessons only.
- Added unit tests for courses/content/progress and HTTP tests for authorization and request validation.

### Files created or modified

- Created `src/modules/learning/**` (module, controllers, services, DTOs, shared constants).
- Modified `src/app.module.ts` — registered `LearningModule`.
- Modified `prisma/seed/permissions.seed.ts` and `prisma/seed/authority-bundle.seed.ts` — LMS grants.
- Created `test/unit/modules/learning/*.spec.ts`, `test/e2e/learning.e2e-spec.ts`.
- Created `docs/progress/backend-learning-progress.md`; updated this log.

### API / interface changes

Additive only; no existing endpoint changed. New endpoints under `/api/v1/learning/...`:

- `POST /learning/courses`, `GET /learning/courses`, `GET /learning/courses/:id`,
  `PATCH /learning/courses/:id`, `PATCH /learning/courses/:id/publish`,
  `PATCH /learning/courses/:id/unpublish`
- `POST|GET /learning/courses/:courseId/modules`, `PATCH /learning/modules/:id`
- `POST|GET /learning/modules/:moduleId/lessons`, `GET|PATCH /learning/lessons/:id`
- `POST /learning/lessons/:lessonId/start`, `POST /learning/lessons/:lessonId/complete`,
  `GET /learning/progress/me`, `GET /learning/progress/me/courses/:courseId`,
  `GET /learning/trainees/:traineeProfileId/progress`

**Breaking changes:** none. Existing responses still use the global success/error envelopes.

### Tests executed and results

- Unit specs added for course, module/lesson, and progress services; e2e-style spec added for 403/400 behavior.
- Actual execution results are recorded in `docs/progress/backend-learning-progress.md` and the final task report.

### Outstanding issues / blockers

- No live PostgreSQL was available in the agent environment; run migrations/seed and a real smoke test in dev.
- Publish does not cascade to modules/lessons (staff must publish each level); revisit in a later sprint.
- Progress endpoints do not yet enforce enrollment/license-class eligibility for a course.

### Integration notes for other teams

- **Frontend:** courses are created as `DRAFT`; call `PATCH /learning/courses/:id/publish` and publish the
  module/lesson `status` values before trainees can see content. Course detail already nests ordered modules and
  lessons, so one request can render the syllabus.
- **Enrollment team:** progress uses `TraineeProfile.userId`; no enrollment lookup is required for Sprint 2.
- **DevOps/data:** re-run `pnpm prisma:seed` in each environment to load the new permission resources/grants.
- **Scheduling/Exams:** `Course` remains the shared parent for future exams; no changes to existing exam models.

---

## 2026-12-02 — Learning (LMS) backend: verification pass

- **Team/module:** Learning (LMS) — `src/modules/learning`
- **Developer:** Ruth Seifu
- **Jira:** EPIC-04 / STORY-04-01-BE (Sprint 2)
- **Agent/task:** Run the real checks for the LMS slice, fix what failed, and record actual results.

### Summary of changes

- No production behavior changed. Verification only surfaced two test-side defects, both fixed:
  the progress service spec passed the fake Prisma object directly while `ProgressService` reads
  `this.prisma.client` (9 failing tests), and several new files failed Prettier.
- Recorded real command output in `docs/progress/backend-learning-progress.md`.

### Files created or modified

- Modified `test/unit/modules/learning/progress.service.spec.ts` — wrap fake as `{ client }`, annotate
  `$transaction` return type (fixes `TS7022`/`TS7024`).
- Formatted `src/modules/learning/**` and the new learning specs/e2e spec with Prettier.
- Modified `docs/progress/backend-learning-progress.md` — replaced placeholder test table with actual results.

### API / interface changes

None. Seed data and endpoints are unchanged from the previous entry.

### Tests executed and results

- `npx tsc --noEmit` (pnpm absent from PATH): **FAIL, exit 2** — single pre-existing error in
  `test/unit/common/guards/permission.guard.spec.ts:38` (session fixture missing `onboardingCompleted`,
  `hasTraineeProfile`). Learning files typecheck cleanly.
- `npx jest --config ./test/jest-unit.json learning`: **PASS** — 3 suites / 25 tests.
- `npx jest --config ./test/jest-e2e.json learning`: **PASS** — 1 suite / 8 tests.
- `node scripts/check-permission-guard-metadata.mjs`: **PASS** (`ok`).

### Outstanding issues / blockers

- Repo-wide `pnpm type:check` stays red until the guards test fixture is updated by its owner.
- Still no live PostgreSQL in this environment; DB-backed smoke test remains to be done in dev/staging.

### Integration notes for other teams

- **Auth/guards owner:** update the `permission.guard.spec.ts` session fixture for the two newer session fields.
- **Frontend/DevOps:** unchanged from the previous entry — publish course → module → lesson, and re-run
  `pnpm prisma:seed` per environment.

---

## 2026-12-02 — Local development database provisioned

- **Team/module:** Backend / dev environment (supports `src/modules/learning`)
- **Developer:** Repo owner (agent-assisted)
- **Jira:** N/A — developer environment setup
- **Agent/task:** Create a working PostgreSQL database for local development without touching `.env`.

### Summary of changes

- Initialized a project-local PostgreSQL 16 cluster in `Backend/.pgdata/` on port **5434**,
  matching the port already documented in `.env.example`. The system cluster on 5432 was left untouched
  (no passwordless sudo available to create roles there).
- Created database `top_ds_ims` (owner `postgres`) and applied all four existing Prisma migrations.
- Ran the idempotent seed: system settings, super admin, permission resources/actions, authority bundles,
  financial settings/currencies, DSIMS catalog, and demo users.
- Verified 128 public tables exist and the `learning:courses`, `learning:content`, `learning:progress`
  permission resources are seeded. `courses` table exists and is empty (no LMS content seeded).

### Files created or modified

- Created `Backend/.pgdata/` — local cluster data directory (gitignored).
- Modified `Backend/.gitignore` — ignore `/.pgdata/`.
- Created `Backend/docs/local-database.md` — connection string and start/stop/reset instructions.
- Updated this log.

### API / interface changes

None. No schema, migration, or endpoint change.

### Tests executed and results

- `npx prisma migrate deploy --schema=./prisma/schema` — **PASS**, 4 migrations applied.
- `node … prisma/seed/main.ts` — **PASS**, seed completed (required placeholder `BETTER_AUTH_SECRET` /
  `BETTER_AUTH_URL` for env validation only; no values were written to `.env`).
- SQL verification — **PASS**: 128 tables in `public`; LMS permission resources present.

### Outstanding issues / blockers

- `.env` still needs `DATABASE_URL=postgresql://postgres:postgres@localhost:5434/top_ds_ims?schema=public`
  before the app can start against this database.
- The cluster is not a system service; it must be started with `pg_ctl` after a reboot (see
  `docs/local-database.md`).
- The app itself has not been started against the new database yet; a real end-to-end smoke test
  (staff publish → trainee progress) is still pending.

### Integration notes for other teams

- Local dev only. Do not use these credentials outside a developer machine.
- **Frontend/devs:** the seeded demo users (`admin@top-ds-ims.local`, etc.) are now available locally.

---

## 2026-12-07 — Learning (LMS) pre-commit verification & deleted-course guard

- **Team/module:** Learning (LMS) — `src/modules/learning`
- **Developer:** Ruth Seifu (agent-assisted)
- **Jira:** EPIC-04 / STORY-04-01-BE (Sprint 2)
- **Agent/task:** Verify LMS implementation, fix `LessonService.getById` soft-delete check, and update test records.

### Summary of changes

- Added `course.deletedAt` filtering in `LessonService.getById` so lessons under a soft-deleted course return `404 Not Found`.
- Added unit test coverage in `test/unit/modules/learning/content.service.spec.ts` for soft-deleted course rejection in `getById`.
- Updated `docs/progress/backend-learning-progress.md` with current verification results (repo-wide `pnpm type:check` is now green).

### Files created or modified

- `src/modules/learning/content/lesson.service.ts`
- `test/unit/modules/learning/content.service.spec.ts`
- `docs/progress/backend-learning-progress.md`
- `docs/agent-work-log.md` (this entry)

### API / interface changes

None.

### Database changes

None.

### Tests executed and results

- `pnpm test -- learning` — **PASS** (3 suites, 26 tests).
- `pnpm type:check` — **PASS** (0 errors).
- `pnpm lint:check` — **PASS** (0 errors; 71 pre-existing warnings in unrelated modules).
- `pnpm check:permission-metadata` — **PASS** (`ok`).
- `pnpm build` — **PASS**.

### Outstanding issues / blockers

- Live DB + Redis end-to-end smoke test remains pending until PostgreSQL (port `5434` / `5432`) and Redis (`6379`) are running.

### Integration notes for other teams

- None beyond the previous LMS entries.
