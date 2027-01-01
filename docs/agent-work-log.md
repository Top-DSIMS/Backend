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

---

## 2026-12-20 — Trainee Mock Exams & Question Bank (LMS)

- **Team/module:** Learning (LMS) — `src/modules/learning`
- **Developer:** Antigravity (agent)
- **Jira:** EPIC-04 / STORY-04-02-BE (Feature F08)
- **Agent/task:** Implement question bank management, mock exam definitions, randomized exam attempts, backend-only automatic scoring, results, and attempt history.

### Summary of changes

- Extended the existing Prisma LMS exam models (`Question`, `ExamAttempt`, `Course`, `Module`, `Lesson`) rather than creating redundant tables, adding normalized `QuestionOption`, `ExamAttemptQuestion`, and `ExamAttemptAnswer` models plus persisted result fields on `ExamAttempt`.
- Added migration `20261220150000_mock_exams` including foreign keys, indexes, and a partial unique index enforcing at most one `IN_PROGRESS` attempt per `(traineeProfileId, examId)`.
- Added `learning:questions`, `learning:exams`, and `learning:exam-attempts` permission resources and seeded grants for `PLATFORM_ADMIN`, `TRAINEE`, `Manager`, and `Viewer` (`SUPER_ADMIN` inherits all resources automatically).
- Added Question Bank (`src/modules/learning/questions/`) with staff CRUD, soft-deactivation, optional course/module/lesson hierarchy validation, single-correct-option validation, and safe trainee read projections that omit `isCorrect` and `explanation`.
- Added Exams and Mock Exam Attempts (`src/modules/learning/exams/`) supporting exam CRUD + publish/unpublish, starting randomized/shuffled attempts, retrieving active attempts, transactional answer submission with strict validation and atomic double-submit protection, backend-only scoring (`score`, `percentage`, `correctCount`, `incorrectCount`, `unansweredCount`, `passed` via `exam.passThreshold` defaulting to `70`, `topicBreakdown`), result review gated until after submission, and paginated attempt history with owner/staff access controls.
- Adaptive exam mode was intentionally not implemented (planned for a later phase).

### Files created or modified

- Modified `prisma/schema/dsims-learning.prisma`
- Created `prisma/schema/migrations/20261220150000_mock_exams/migration.sql`
- Modified `src/modules/learning/shared/learning.constants.ts`
- Modified `src/modules/learning/learning.module.ts`
- Modified `prisma/seed/permissions.seed.ts`
- Modified `prisma/seed/authority-bundle.seed.ts`
- Created `src/modules/learning/questions/question.controller.ts`
- Created `src/modules/learning/questions/question.service.ts`
- Created `src/modules/learning/questions/dto/create-question.dto.ts`
- Created `src/modules/learning/questions/dto/update-question.dto.ts`
- Created `src/modules/learning/questions/dto/list-questions-query.dto.ts`
- Created `src/modules/learning/exams/exam.controller.ts`
- Created `src/modules/learning/exams/exam.service.ts`
- Created `src/modules/learning/exams/exam-attempt.controller.ts`
- Created `src/modules/learning/exams/exam-attempt.service.ts`
- Created `src/modules/learning/exams/dto/create-exam.dto.ts`
- Created `src/modules/learning/exams/dto/update-exam.dto.ts`
- Created `src/modules/learning/exams/dto/list-exams-query.dto.ts`
- Created `src/modules/learning/exams/dto/submit-exam-attempt.dto.ts`
- Created `src/modules/learning/exams/dto/list-exam-attempts-query.dto.ts`
- Created `test/unit/modules/learning/question.service.spec.ts`
- Created `test/unit/modules/learning/exam.service.spec.ts`
- Created `test/unit/modules/learning/exam-attempt.service.spec.ts`
- Created `test/e2e/learning-exams.e2e-spec.ts`
- Modified `docs/agent-work-log.md` (this entry)

### API / interface changes

Additive only; no existing endpoint changed. New endpoints under `/api/v1/learning`:

- `POST /learning/questions`, `GET /learning/questions`, `GET /learning/questions/:id`, `PATCH /learning/questions/:id`, `DELETE /learning/questions/:id`
- `POST /learning/exams`, `GET /learning/exams`, `GET /learning/exams/:id`, `PATCH /learning/exams/:id`, `PATCH /learning/exams/:id/publish`, `PATCH /learning/exams/:id/unpublish`
- `POST /learning/exams/:examId/attempts`, `GET /learning/exams/:examId/attempts/active`
- `GET /learning/exam-attempts/me`, `GET /learning/exam-attempts/:attemptId`, `POST /learning/exam-attempts/:attemptId/submit`, `GET /learning/exam-attempts/:attemptId/result`
- `GET /learning/trainees/:traineeProfileId/exam-attempts`

### Database changes

- Extended `question_bank` with nullable `courseId`, `moduleId`, `lessonId` foreign keys/indexes and made legacy `choicesJson` nullable.
- Extended `exam_attempts` with `totalQuestions`, `correctCount`, `incorrectCount`, `unansweredCount`, `passThreshold`, `passed`, and `scoredAt`.
- Added tables `question_options`, `exam_attempt_questions`, and `exam_attempt_answers` with foreign keys, unique constraints, and indexes.
- Added partial unique index `exam_attempts_one_active_per_trainee_exam_idx` on `exam_attempts ("traineeProfileId", "examId") WHERE "status" = 'IN_PROGRESS'`.
- Added permission resources `learning:questions`, `learning:exams`, `learning:exam-attempts` and authority-bundle/role seed grants.
- Migration was NOT applied to a live database in this environment (PostgreSQL on ports 5434/5432 was not running).

### Tests executed and results

- `pnpm prisma:generate` — **PASS**
- `prisma validate --schema=./prisma/schema` — **PASS**
- `pnpm check:permission-metadata` — **PASS** (`ok`)
- `pnpm test -- learning` — **PASS** (6 suites, 58 tests)
- `jest --config ./test/jest-unit.json test/unit/modules/learning/question.service.spec.ts test/unit/modules/learning/exam-attempt.service.spec.ts --runInBand` (after fixing TS7022/TS7024 mock annotations) — **PASS** (2 suites, 28 tests)
- `jest --config ./test/jest-e2e.json learning --runInBand` — **PASS** (2 suites, 19 tests)
- `node --max-old-space-size=4096 ./node_modules/typescript/bin/tsc --noEmit --skipLibCheck --incremental false` — **PASS** (0 errors)
- `pnpm lint:check` — **PASS** (0 errors; 71 pre-existing warnings in unrelated modules, 0 warnings in new/modified files)
- `node --max-old-space-size=4096 ./node_modules/@nestjs/cli/bin/nest.js build` — **PASS**
- Not executed: `prisma migrate deploy` and `pnpm prisma:seed` against a live PostgreSQL instance (no PostgreSQL running on 5434 or 5432 in this environment).

### Outstanding issues / blockers

- Live PostgreSQL migration/seed/smoke test pending in an environment with PostgreSQL running (`docs/local-database.md`).
- Legacy `question_bank.choicesJson` and `exam_attempts.answersJson` columns remain nullable for backward compatibility and are not populated by the new services.

### Integration notes for other teams

- **Frontend:** Create and publish exams (`PATCH /learning/exams/:id/publish`) and populate active questions (`POST /learning/questions`) before trainees start attempts. Submit only `{ answers: [{ questionId, selectedOptionId }] }`; extra fields like `score`, `passed`, or `isCorrect` are rejected with `400`.
- **DevOps/data:** Run `pnpm prisma migrate deploy --schema=./prisma/schema` and `pnpm prisma:seed` in each environment to apply migration `20261220150000_mock_exams` and seed the new permissions.

---

## 2026-12-20 — Practical Driving Skills Assessment (LMS)

- **Team/module:** Learning (LMS) — `src/modules/learning`
- **Developer:** Antigravity (agent)
- **Jira:** EPIC-04 / STORY-04-03-BE (Feature F06)
- **Agent/task:** Implement license-class-based competency checklists and trainer practical driving skills assessments with backend-only scoring and history.

### Summary of changes

- Extended the existing DSIMS competency schema (`prisma/schema/dsims-competency.prisma`) rather than duplicating `Skill` and `SkillScore`, adding `CompetencyChecklist`, `PracticalAssessment`, and `PracticalAssessmentStatus` (`DRAFT`, `SUBMITTED`), and linking `Skill` (with `checklistId`, `maxScore`) and `SkillScore` (with `assessmentId`, `score`, `maxScore`, `isNotApplicable`, nullable `level`).
- Added migration `20261220163000_practical_assessments` with foreign keys, indexes, `@@unique([sessionId, traineeProfileId])` on `practical_assessments`, and `@@unique([assessmentId, skillId])` on `skill_scores`.
- Added `learning:checklists` and `learning:practical-assessments` permission resources and seeded grants for `PLATFORM_ADMIN`, `TRAINER` (new system bundle), `TRAINEE`, `Manager`, and `Viewer` (`SUPER_ADMIN` inherits all resources).
- Implemented Competency Checklists (`src/modules/learning/checklists/`) with CRUD, license-class lookup (`GET /learning/checklists/by-license-class/:licenseClass`) validating license class and optional trainee enrollment match, and item management with soft-deactivation (`isActive: false`) so historical scores are preserved.
- Implemented Practical Driving Assessments (`src/modules/learning/practical-assessments/`) with trainer/session/trainee/license-class validation, transactional evaluation submission, backend-only scoring (`totalScore`, `maxScore`, `percentage`, `passed` against configurable `passThreshold` defaulting to `70`, excluding `isNotApplicable` items), atomic immutability once `SUBMITTED`, result retrieval, and trainee/trainer history endpoints.

### Files created or modified

- Modified `prisma/schema/dsims-enums.prisma`
- Modified `prisma/schema/dsims-competency.prisma`
- Modified `prisma/schema/user.prisma`
- Modified `prisma/schema/dsims-profile.prisma`
- Modified `prisma/schema/dsims-scheduling.prisma`
- Created `prisma/schema/migrations/20261220163000_practical_assessments/migration.sql`
- Modified `prisma/seed/permissions.seed.ts`
- Modified `prisma/seed/authority-bundle.seed.ts`
- Modified `src/modules/learning/shared/learning.constants.ts`
- Modified `src/modules/learning/learning.module.ts`
- Created `src/modules/learning/checklists/checklist.controller.ts`
- Created `src/modules/learning/checklists/checklist.service.ts`
- Created `src/modules/learning/checklists/dto/create-checklist.dto.ts`
- Created `src/modules/learning/checklists/dto/update-checklist.dto.ts`
- Created `src/modules/learning/checklists/dto/list-checklists-query.dto.ts`
- Created `src/modules/learning/practical-assessments/practical-assessment.controller.ts`
- Created `src/modules/learning/practical-assessments/practical-assessment.service.ts`
- Created `src/modules/learning/practical-assessments/dto/create-practical-assessment.dto.ts`
- Created `src/modules/learning/practical-assessments/dto/submit-practical-assessment.dto.ts`
- Created `src/modules/learning/practical-assessments/dto/list-practical-assessments-query.dto.ts`
- Created `test/unit/modules/learning/checklist.service.spec.ts`
- Created `test/unit/modules/learning/practical-assessment.service.spec.ts`
- Created `test/e2e/learning-practical-assessments.e2e-spec.ts`
- Modified `docs/agent-work-log.md` (this entry)

### API / interface changes

Additive only; no existing endpoint changed. New endpoints under `/api/v1/learning`:

- `POST /learning/checklists`, `GET /learning/checklists`, `GET /learning/checklists/by-license-class/:licenseClass`, `GET /learning/checklists/:id`, `PATCH /learning/checklists/:id`
- `POST /learning/checklists/:id/items`, `PATCH /learning/checklists/:id/items/:itemId`, `DELETE /learning/checklists/:id/items/:itemId`
- `POST /learning/practical-assessments`, `GET /learning/practical-assessments/me`, `GET /learning/practical-assessments/:id`, `POST /learning/practical-assessments/:id/submit`, `GET /learning/practical-assessments/:id/result`
- `GET /learning/trainees/:traineeProfileId/practical-assessments`

### Database changes

- Added enum `PracticalAssessmentStatus` (`DRAFT`, `SUBMITTED`).
- Added tables `competency_checklists` and `practical_assessments`.
- Extended `skills` (`checklistId`, `maxScore`) and `skill_scores` (`assessmentId`, `score`, `maxScore`, `isNotApplicable`, nullable `level`).
- Added permission resources `learning:checklists` and `learning:practical-assessments` plus `TRAINER` authority bundle and permission grants.
- Migration was NOT applied to a live PostgreSQL instance in this environment (no local DB running).

### Tests executed and results

- `pnpm prisma:generate` — **PASS**
- `npx prisma validate --schema=./prisma/schema` — **PASS**
- `pnpm check:permission-metadata` — **PASS** (`ok`)
- `pnpm test -- learning` — **PASS** (8 suites, 72 tests)
- `npx jest --config ./test/jest-e2e.json learning --runInBand` — **PASS** (3 suites, 23 tests)
- `node --max-old-space-size=4096 ./node_modules/typescript/bin/tsc --noEmit --skipLibCheck --incremental false` — **PASS** (0 errors)
- `pnpm lint:check` — **PASS** (0 errors; 71 pre-existing warnings in unrelated modules)
- `node --max-old-space-size=4096 ./node_modules/@nestjs/cli/bin/nest.js build` — **PASS**
- Not executed: `prisma migrate deploy` and `pnpm prisma:seed` against a live PostgreSQL instance.

### Outstanding issues / blockers

- Live PostgreSQL migration (`20261220163000_practical_assessments`), seed execution, and live DB smoke test remain pending in an environment with PostgreSQL running (`docs/local-database.md`).

### Integration notes for other teams

- **Frontend:** Fetch active criteria for a trainee's license class via `GET /learning/checklists/by-license-class/:licenseClass?traineeProfileId=<uuid>`. On `POST /learning/practical-assessments/:id/submit`, send only `{ evaluations: [{ skillId, level?, score?, isNotApplicable?, comment? }], trainerFeedback? }`; client-supplied score totals are rejected with `400`.
- **DevOps/data:** Run `pnpm prisma migrate deploy --schema=./prisma/schema` and `pnpm prisma:seed` to apply `20261220163000_practical_assessments` and seed the `TRAINER` bundle and new `learning:*` permissions.

---

## 2026-12-20 — Digital Certificate Issuance & Public Verification (LMS)

- **Team/module:** Learning (LMS) — `src/modules/learning`
- **Developer:** Antigravity (agent)
- **Jira:** EPIC-04 / STORY-04-05-BE (Feature F09)
- **Agent/task:** Implement eligible digital certificate issuance, QR code generation, unauthenticated public verification, revocation, and trainee/school history.

### Summary of changes

- Extended the existing `Certificate` model (`prisma/schema/dsims-certificate.prisma`) and `CertificateStatus` enum (`ISSUED`, `REVOKED`, `EXPIRED`) rather than creating duplicate tables, adding `verificationToken` (`@unique`), `verificationUrl`, `branchId`, `licenseClass`, `expiresAt`, and `revokedById`.
- Added migration `20261220170000_digital_certificates` with foreign keys, indexes, and partial unique index `certificates_active_trainee_course_idx` preventing duplicate active `ISSUED` certificates for the same `(traineeProfileId, courseId)`.
- Added `learning:certificates` permission resource and seeded grants for `PLATFORM_ADMIN`, `TRAINEE`, `Manager`, and `Viewer` (`SUPER_ADMIN` inherits all resources).
- Installed `qrcode` (`1.5.4`) and `@types/qrcode` (`1.5.6`) for generating PNG data URLs and SVG QR codes encoding the public verification URL.
- Implemented `CertificateService`, `CertificateController`, and `PublicCertificateController` (`@Public()`) supporting eligibility validation (reusing `LessonProgress`, `ExamAttempt`, `PracticalAssessment`, and `Enrollment.package.packageType`), branch-scoped admin authorization via `BranchMembership`, unpredictable `CERT-YYYY-<HEX>` numbers and 192-bit `base64url` verification tokens, `CertificateVerificationLog` recording, non-destructive revocation, and trainee/school history.

### Files created or modified

- Modified `package.json`, `pnpm-lock.yaml`
- Modified `prisma/schema/dsims-enums.prisma`
- Modified `prisma/schema/dsims-certificate.prisma`
- Modified `prisma/schema/dsims-organization.prisma`
- Modified `prisma/schema/user.prisma`
- Created `prisma/schema/migrations/20261220170000_digital_certificates/migration.sql`
- Modified `prisma/seed/permissions.seed.ts`
- Modified `prisma/seed/authority-bundle.seed.ts`
- Modified `src/modules/learning/shared/learning.constants.ts`
- Modified `src/modules/learning/learning.module.ts`
- Created `src/modules/learning/certificates/certificate.service.ts`
- Created `src/modules/learning/certificates/certificate.controller.ts`
- Created `src/modules/learning/certificates/public-certificate.controller.ts`
- Created `src/modules/learning/certificates/dto/issue-certificate.dto.ts`
- Created `src/modules/learning/certificates/dto/revoke-certificate.dto.ts`
- Created `src/modules/learning/certificates/dto/list-certificates-query.dto.ts`
- Created `test/unit/modules/learning/certificate.service.spec.ts`
- Created `test/e2e/learning-certificates.e2e-spec.ts`
- Modified `docs/agent-work-log.md` (this entry)

### API / interface changes

Additive only; no existing endpoint changed. New endpoints under `/api/v1/learning`:

- `POST /learning/certificates` (issue certificate)
- `GET /learning/certificates/me` (trainee's own certificates)
- `GET /learning/certificates/history` (school admin history)
- `GET /learning/certificates/:id` (certificate details)
- `GET /learning/certificates/:id/qr?format=dataUrl|svg` (QR code)
- `POST /learning/certificates/:id/revoke` (revoke with reason)
- `GET /learning/trainees/:traineeProfileId/certificates`
- `GET /learning/schools/:branchId/certificates`
- `GET /learning/certificates/verify/:token` (`@Public()` — unauthenticated verification)

### Database changes

- Added `EXPIRED` to `CertificateStatus`.
- Extended `certificates` with `verificationToken`, `verificationUrl`, `branchId`, `licenseClass`, `expiresAt`, and `revokedById`, plus `certificates_active_trainee_course_idx`.
- Added `learning:certificates` permission resource and seed grants.
- Migration was NOT applied to a live PostgreSQL instance in this environment (no local DB running).

### Tests executed and results

- `pnpm prisma:generate` — **PASS**
- `npx prisma validate --schema=./prisma/schema` — **PASS**
- `pnpm check:permission-metadata` — **PASS** (`ok`)
- `pnpm test -- learning` — **PASS** (9 suites, 79 tests)
- `npx jest --config ./test/jest-e2e.json learning --runInBand` — **PASS** (4 suites, 28 tests)
- `node --max-old-space-size=4096 ./node_modules/typescript/bin/tsc --noEmit --skipLibCheck --incremental false` — **PASS** (0 errors)
- `pnpm lint:check` — **PASS** (0 errors; 71 pre-existing warnings in unrelated modules)
- `node --max-old-space-size=4096 ./node_modules/@nestjs/cli/bin/nest.js build` — **PASS**
- Not executed: `prisma migrate deploy` and `pnpm prisma:seed` against a live PostgreSQL instance.

### Outstanding issues / blockers

- Live PostgreSQL migration (`20261220170000_digital_certificates`), seed execution, and live DB smoke test remain pending in an environment with PostgreSQL running (`docs/local-database.md`).

### Integration notes for other teams

- **Frontend:** Public QR verification calls `GET /api/v1/learning/certificates/verify/:token` without auth and receives `{ valid, verificationResult, certificate: { number, status, licenseClass, issuedAt, expiresAt, revokedAt, traineeName, issuingSchool, course } }`. Fetch QR images via `GET /api/v1/learning/certificates/:id/qr?format=dataUrl|svg`.
- **DevOps/data:** Run `pnpm prisma migrate deploy --schema=./prisma/schema` and `pnpm prisma:seed` to apply `20261220170000_digital_certificates` and seed `learning:certificates`.

---

## 2026-12-27 — Practical Training Management (Scheduling, Attendance, Trainer Management)

- **Team/module:** Practical Training — `src/modules/practical-training`
- **Developer:** Antigravity (agent)
- **Jira:** N/A (FR-026 – FR-058)
- **Agent/task:** Implement Practical Training Management backend: Trainer Management (FR-049–FR-058), Training Scheduling & Booking (FR-026–FR-036), and QR/GPS Attendance Management (FR-037–FR-048).

### Summary of changes

- Extended existing Prisma DSIMS models (`TrainerProfile`, `TrainingSession`, `WaitlistEntry`, `Branch`, `TraineeProfile`, `Enrollment`, `User`) and added normalized tables `trainer_documents`, `trainee_availability`, `trainer_unavailable_periods`, `session_reschedule_requests`, `scheduling_history`, `qr_code_tokens`, `attendance_records`, and `attendance_correction_requests` via migration `20261227172000_practical_training_management`.
- Added permission resources `training:trainers`, `training:schedules`, and `training:attendance` plus the `MANAGEMENT` authority bundle and permission grants across `SUPER_ADMIN`, `PLATFORM_ADMIN`, `MANAGEMENT`, `REGISTRAR`, `TRAINER`, and `TRAINEE` (kept `THEORY_TEACHER` strictly separate).
- Implemented `TrainerService` & `TrainerController` (`src/modules/practical-training/trainers/`): trainer registration, profile updates with role-based field restrictions, license/qualification document upload & verification, expiring credential tracking, recurring availability & unavailable periods, vehicle custody assignment (`AssetDriverAssignment`) with double-booking prevention, trainer dashboard, and date-filtered performance reports.
- Implemented `SchedulingService` & `SchedulingController` (`src/modules/practical-training/scheduling/`): transactional session assignment with `pg_advisory_xact_lock` concurrency protection and overlap/availability/maintenance checks, trainee availability, auto-matching recommendations, alternative slot lookup, reschedule requests & approvals preserving original booking data in `SchedulingHistory`, session cancellations with waitlist notifications & waitlist assignment, vehicle replacement suggestions & `SessionSubstitution` history, and utilization reports.
- Implemented `AttendanceService` & `AttendanceController` (`src/modules/practical-training/attendance/`): SHA-256 hashed expiring student-specific QR tokens, QR check-in/check-out with replay & wrong-student prevention, server-side timestamps, 1-hour session duration tracking (late detection, incomplete vs completed), Haversine yard geofence GPS verification (handling denied/unavailable GPS and protecting raw coordinates), early termination recording, non-destructive attendance correction requests preserving `originalSnapshotJson`, and role-specific dashboards (Registrar, Management, Trainer, Student).
- Note: This repository is Backend-only (`TopDS/Backend`); frontend UI screens are not present in this workspace.

### Files created or modified

- Modified `prisma/schema/dsims-enums.prisma`, `prisma/schema/dsims-profile.prisma`, `prisma/schema/dsims-scheduling.prisma`, `prisma/schema/dsims-attendance.prisma`, `prisma/schema/dsims-enrollment.prisma`, `prisma/schema/dsims-organization.prisma`, `prisma/schema/user.prisma`
- Created `prisma/schema/migrations/20261227172000_practical_training_management/migration.sql`
- Modified `prisma/seed/permissions.seed.ts`, `prisma/seed/authority-bundle.seed.ts`
- Modified `src/app.module.ts`
- Created `src/modules/practical-training/practical-training.module.ts`
- Created `src/modules/practical-training/shared/practical-training.constants.ts`, `geo.util.ts`, `availability.helper.ts`
- Created `src/modules/practical-training/trainers/*` (controller, service, DTOs)
- Created `src/modules/practical-training/scheduling/*` (controller, service, DTOs)
- Created `src/modules/practical-training/attendance/*` (controller, service, DTOs)
- Created `test/unit/modules/practical-training/*.spec.ts` (3 suites) and `test/e2e/practical-training.e2e-spec.ts`
- Modified `docs/agent-work-log.md` (this entry)

### API / interface changes

Additive only under `/api/v1/practical-training`:

- Trainers: `POST|GET /trainers`, `GET /trainers/me/profile`, `GET /trainers/me/dashboard`, `GET /trainers/documents/expiring`, `GET /trainers/reports/performance`, `GET|PATCH /trainers/:id`, `POST|GET /trainers/:id/documents`, `PATCH /trainers/documents/:documentId/verify`, `PUT|GET /trainers/:id/availability`, `POST /trainers/:id/unavailability`, `DELETE /trainers/unavailability/:periodId`, `POST|GET /trainers/:id/vehicles`, `PATCH /trainers/vehicle-assignments/:assignmentId/return`, `GET /trainers/:id/performance`
- Schedules: `POST|GET /schedules/sessions`, `POST /schedules/auto-match`, `GET /schedules/reports/utilization`, `GET /schedules/reschedule-requests`, `PATCH /schedules/reschedule-requests/:requestId/decide`, `POST|GET /schedules/waitlist`, `POST /schedules/waitlist/:entryId/assign`, `PUT|GET /schedules/trainees/:traineeProfileId/availability`, `GET|PATCH /schedules/sessions/:id`, `GET /schedules/sessions/:id/alternative-slots`, `POST /schedules/sessions/:id/reschedule-requests`, `POST /schedules/sessions/:id/cancel`, `GET /schedules/sessions/:id/replacement-vehicles`, `POST /schedules/sessions/:id/replace-vehicle`, `GET /schedules/sessions/:id/history`
- Attendance: `POST /attendance/sessions/:sessionId/qr`, `POST /attendance/check-in`, `POST /attendance/check-out`, `POST /attendance/sessions/:sessionId/trainer-verify`, `POST /attendance/sessions/:sessionId/early-termination`, `POST /attendance/records/:recordId/corrections`, `GET /attendance/corrections`, `PATCH /attendance/corrections/:correctionId/decide`, `GET /attendance/records`, `GET /attendance/dashboards/{registrar,management,trainer,student}`

### Database changes

- Applied migration `20261227172000_practical_training_management` to local PostgreSQL (`localhost:5434/top_ds_ims`) and ran `pnpm prisma:seed` (56 resources, 9 authority bundles including `MANAGEMENT`).

### Tests executed and results

- `npx prisma validate --schema=./prisma/schema` — **PASS**
- `pnpm prisma:generate` — **PASS**
- `npx prisma migrate deploy --schema=./prisma/schema` — **PASS** (`20261227172000_practical_training_management` applied)
- `pnpm prisma:seed` — **PASS**
- `pnpm check:permission-metadata` — **PASS** (`ok`)
- `node --max-old-space-size=4096 ./node_modules/typescript/bin/tsc --noEmit --skipLibCheck --incremental false` — **PASS** (0 errors)
- `NODE_OPTIONS="--max-old-space-size=4096" pnpm lint:check` — **PASS** (0 errors; 89 warnings, 0 in new `src/modules/practical-training` files)
- `npx jest --config ./test/jest-unit.json practical-training --runInBand` — **PASS** (3 suites, 23 tests)
- `npx jest --config ./test/jest-e2e.json practical-training --runInBand` — **PASS** (1 suite, 3 tests)

### Outstanding issues / blockers

- Frontend UI screens are out of scope for this Backend-only repository (`TopDS/Backend`).

### Integration notes for other teams

- **Frontend:** Consume `/api/v1/practical-training/{trainers,schedules,attendance}` endpoints; use `qrDataUrl` from `POST /attendance/sessions/:sessionId/qr` to display QR codes and submit `{ token, latitude, longitude, permissionDenied }` to `POST /attendance/check-in`.
- **DevOps/data:** Run `pnpm prisma migrate deploy --schema=./prisma/schema` and `pnpm prisma:seed` in each environment.

---

## 2026-12-27 — Resolve PR merge conflicts with origin/main

- **Team/module:** Backend / Practical Training & LMS — `prisma/schema`, `prisma/seed`
- **Developer:** Antigravity (agent)
- **Jira:** N/A
- **Agent/task:** Merge `origin/main` into `backend/ruth` and resolve schema, seed, and generated Prisma client conflicts for PR creation.

### Summary of changes

- Merged `origin/main` (`ff4f1f2`, PR #7 `feat/enrollment-lms-exam-backend`) into `backend/ruth`.
- Resolved additive merge conflicts in `prisma/schema/dsims-enrollment.prisma` (keeping `trainingSessions` alongside `statusHistory`, `classMembership`, and `referralRedemption`), `prisma/seed/permissions.seed.ts` (keeping `learning:resources` and `training:trainers|schedules|attendance`), and `prisma/seed/authority-bundle.seed.ts` (keeping both `learning:resources` and `training:*` grants on `PLATFORM_ADMIN` and `TRAINEE`).
- Regenerated the Prisma client (`prisma/generated/*`) from the merged schema.

### Files created or modified

- Modified `prisma/schema/dsims-enrollment.prisma`
- Modified `prisma/seed/permissions.seed.ts`
- Modified `prisma/seed/authority-bundle.seed.ts`
- Regenerated `prisma/generated/*`
- Modified `docs/agent-work-log.md` (this entry)

### API / interface changes

None.

### Database changes

- Merged `Enrollment` model relations in `prisma/schema/dsims-enrollment.prisma` and permission seed entries in `prisma/seed/permissions.seed.ts` and `prisma/seed/authority-bundle.seed.ts`.
- Live PostgreSQL migration/seed was not re-run after this merge.

### Tests executed and results

- `npx prisma validate --schema=./prisma/schema` — **PASS**
- `pnpm prisma:generate` — **PASS**
- `pnpm check:permission-metadata` — **PASS** (`ok`)
- `node --max-old-space-size=4096 ./node_modules/typescript/bin/tsc --noEmit --skipLibCheck --incremental false` — **PASS** (0 errors)
- `NODE_OPTIONS="--max-old-space-size=4096" pnpm lint:check` — **PASS** (0 errors)
- `pnpm test` — **PASS** (41 suites, 232 tests)
- Not executed: `pnpm test:e2e`, `prisma migrate deploy`, `pnpm prisma:seed` after the merge.

### Outstanding issues / blockers

- Push `backend/ruth` to `origin/backend/ruth` so GitHub reflects the conflict-free merge.

### Integration notes for other teams

- **DevOps/data:** Run `pnpm prisma migrate deploy --schema=./prisma/schema` and `pnpm prisma:seed` after merging.

## 2026-12-28 — Developer 4: Reports and Transport Authority modules

- **Team/module:** Finance and Administration — `src/modules/reports`, `src/modules/transport-authority`
- **Developer:** Developer 4 (agent-assisted)
- **Jira:** N/A
- **Agent/task:** Implement Reports/Management Dashboard and Government/Transport Authority Integration; reuse existing Financial and Notification/Announcement modules.

### Summary of changes

- Added `ReportsModule` with management/registrar/trainer/student dashboard aggregates, report run execution and history, and report schedule CRUD.
- Added `TransportAuthorityModule` with qualified student listing, submission CRUD, student exam result tracking, and export.
- Added Prisma models `ReportRun`, `ReportSchedule`, `TransportAuthoritySubmission`, `TransportAuthoritySubmissionStudent` plus enums.
- Added permission resources `report:dashboard`, `report:runs`, `report:schedules`, `transport-authority:submissions` and granted them to relevant authority bundles.
- Reused existing `FinancialModule` and `NotificationModule`/`AnnouncementModule` for Financial Management and Communication/Notifications without modifying their schemas or routes.

### Files created or modified

- Created `prisma/schema/dsims-reports.prisma`, `prisma/schema/dsims-transport-authority.prisma`.
- Modified `prisma/schema/user.prisma`, `prisma/schema/dsims-organization.prisma`, `prisma/schema/dsims-profile.prisma`, `prisma/schema/dsims-enrollment.prisma` (relation fields only).
- Created `prisma/schema/migrations/20261228120000_reports_transport_authority/migration.sql`.
- Created `src/modules/reports/**` and `src/modules/transport-authority/**`.
- Modified `src/app.module.ts`.
- Modified `prisma/seed/permissions.seed.ts` and `prisma/seed/authority-bundle.seed.ts`.
- Modified `docs/agent-work-log.md`.

### API / interface changes

- New endpoints under `/api/v1/reports/*` and `/api/v1/transport-authority/*`.
- No existing endpoints changed.

### Database changes

- New tables: `report_runs`, `report_schedules`, `transport_authority_submissions`, `transport_authority_submission_students`.
- New enums: `ReportType`, `ReportRunStatus`, `ReportScheduleFrequency`, `TransportAuthoritySubmissionStatus`, `NationalExamResultStatus`.
- New permission resources and authority-bundle grants.

### Tests executed and results

- Not executed: no `node_modules` or PostgreSQL available in this environment.

### Outstanding issues / blockers

- Run `pnpm prisma:generate`, `pnpm prisma:migrate`, `pnpm prisma:seed`, and `pnpm build` in an environment with dependencies and PostgreSQL.

### Integration notes for other teams

- **Frontend:** Consume new report and transport-authority endpoints; financial and notifications remain under existing `/financial` and `/notifications` routes.
- **DevOps/data:** Apply migration `20261228120000_reports_transport_authority` and re-run seed.

---

## 2026-12-30 — Local stack run and DS-IMS main-features gap analysis

- **Team/module:** Full stack local review — Backend, admin-dashboard, app-dashboard, top-website
- **Developer:** Auto (agent)
- **Jira:** N/A
- **Agent/task:** Run the local apps after pulling latest main, and compare implementation against `docs/backlog/DS-IMS_Main_Features.md`.

### Summary of changes

- Recreated local PostgreSQL on `localhost:5434`, applied all 11 Prisma migrations, and seeded demo users plus LMS catalog.
- Started Backend on `3001`, admin-dashboard on `3000`, app-dashboard on `3002`, and top-website on `3003`.
- Confirmed admin operations pages exist, while student/trainer/public apps remain auth + generic admin boilerplate.
- Completed a 14-feature gap analysis: Features 1–6 have the strongest backend; Features 7–10 are schema/stubs and are not mounted in `AppModule`; admin UI calls `/api/admin/*` while Backend serves `/api/v1/*`.

### Files created or modified

- Modified `docs/agent-work-log.md` (this entry)
- Local-only: `Backend/.pgdata`, frontend `.env` files, `admin-dashboard/.env` development flags

### API / interface changes

None.

### Database changes

- Applied migrations through `20261228120000_reports_transport_authority` on `localhost:5434/top_ds_ims` and ran `pnpm prisma:seed`.

### Tests executed and results

- Live HTTP: admin login, app-dashboard, top-website, and Swagger returned 200. Backend `/api/v1/health` returns 503 because SMTP/FCM/Redis are unavailable locally; database check is ok.
- Confirmed `GET /api/admin/dashboard/overview/` returns 404. Fleet/fuel/maintenance/safety modules are not imported in `AppModule`.

### Outstanding issues / blockers

- Admin UI and Backend API contracts are not aligned.
- Features 7–10 modules exist on disk but are not registered in `AppModule`.
- Trainee/trainer LMS, exam, scheduling, and QR attendance UIs are missing.
- Local Redis (`6379`), SMTP, and FCM are not healthy.

### Integration notes for other teams

- **Frontend:** Point admin screens at `/api/v1` enrollment, learning, practical-training, reports, financial, and transport-authority routes after those backends are complete.
- **DevOps/data:** Keep the local cluster on 5434; `Backend/.env` still lists 5432.

---

## 2026-12-30 — Close remaining DS-IMS backend gaps against main features

- **Team/module:** Backend — enrollment, LMS, exams, scheduling, attendance, fleet, fuel, maintenance, safety, finance, reports, transport authority
- **Developer:** Auto (agent)
- **Jira:** N/A
- **Agent/task:** Implement remaining backend gaps from `docs/backlog/DS-IMS_Main_Features.md` while leaving frontend UI unchanged.

### Summary of changes

- Closed leftover backend gaps across all 14 MD features: active-enrollment uniqueness, identity uniqueness, richer enrollment history, education-grade capture on certificate review, inviter rewards after the inviter is fully paid, installment due settlement/refund restore, lesson/resource access and progress, mock-exam timeout and category sampling, 60-minute sessions, trainer license fields, waitlist offer expiry, vehicle create requirements, fuel pay-before-credit, inspection evidence before returning a vehicle, announcement permissions/notifications, management dashboard class/attendance/utilization, TA registered-student roster, and CSV email attachments.
- Applied migration `20261230180000_md_wave2_gaps` on local PostgreSQL `5434` and re-seeded authority bundles.
- Frontend work was left for the other teams.

### Files created or modified

- Enrollment, learning, exams, practical-training, fleet, fuel, maintenance, safety, finance, reports, operations reminders, mailer, and transport-authority backend modules.
- Prisma schema/migration for resource progress and inspection evidence.
- Authority-bundle seed grants for announcements and management exam-attempt reads.
- Unit tests covering the tightened backend rules.
- This work log.

### API / interface changes

- `GET /api/v1/enrollments/:id/history` now returns documents, locked price, and invoices.
- `GET /api/v1/learning/portal/students`, `GET /api/v1/learning/resources/progress/me`, `POST /api/v1/learning/resources/:id/complete`.
- `GET /api/v1/transport-authority/registered-students` and `/export`.
- Maintenance and accident clear endpoints now require inspection notes.
- Vehicle create requires model, type, year, insurance expiry, and registration expiry.
- Trainer create requires license and instructor-permit details.

### Database changes

- Added `resource_progress`.
- Added inspection fields on `work_orders` and `accident_reports`.
- Applied `20261230180000_md_wave2_gaps` on `localhost:5434/top_ds_ims`.

### Tests executed and results

- `pnpm type:check` passed.
- Unit tests: 47 suites / 283 tests passed.
- `pnpm lint:check`: 0 errors, 96 pre-existing warnings.
- `pnpm build` passed.
- Live smoke on `:3001`: login 201/token, Better Auth 200 with Origin, dashboard/fleet/fuel/maintenance/safety/TA/LMS/export routes 200. Admin `GET /financial/payments/status/me` remains 403 because PLATFORM_ADMIN lacks `invoice:own`; staff use `/payments/status/:userId` (200).

### Outstanding issues / blockers

- Local Redis (`6379`), SMTP, and FCM remain unavailable; `/health` can still return 503 while `/health/live` is 200.
- Telebirr live payout API, telematics hardware, and parts inventory remain recorded-reference/manual GPS.
- Changes are local and uncommitted.

### Integration notes for other teams

- **Frontend:** Consume the new roster, LMS progress, inspection-note, and required vehicle/trainer fields when UI work resumes.
- **DevOps/data:** Apply `20261230180000_md_wave2_gaps` and re-run seed so announcement and exam-attempt permissions land.

---

## 2026-12-30 — Close remaining scheduling, attendance, referral, and utilization gaps

- **Team/module:** Backend — scheduling, attendance, fleet, safety, enrollment, reports
- **Developer:** Auto (agent)
- **Jira:** N/A
- **Agent/task:** Finish leftover backend rules that later audits still listed after the main MD pass.

### Summary of changes

- Practical sessions now require recorded trainer and student availability, a vehicle assigned to that trainer, and matching license classes.
- Auto-match uses the same license, permit, leave, and fleet eligibility rules and only recommends the trainer’s assigned vehicle.
- Vehicle replacement checks replacement-vehicle booking conflicts before rewriting future sessions.
- Student checkout now requires trainer attendance verification first.
- Accident reports require the involved student.
- A fully paid inviter now receives a local refund record for the referral discount.
- Management dashboard utilization now uses completed session hours.

### Files created or modified

- `src/modules/practical-training/shared/availability.helper.ts`
- `src/modules/practical-training/scheduling/scheduling.service.ts`
- `src/modules/practical-training/attendance/attendance.service.ts`
- `src/modules/fleet/fleet.service.ts`
- `src/modules/safety/dto/safety.dto.ts`
- `src/modules/safety/safety.service.ts`
- `src/modules/enrollment/shared/enrollment-create.service.ts`
- `src/modules/reports/reports.service.ts`
- Related unit tests and this work log.

### API / interface changes

- Accident create now requires `traineeUserId`.
- Session create/reschedule reject unassigned vehicles, missing availability, and license-class mismatches.
- Checkout rejects completion until trainer GPS verification exists.
- Management dashboard `utilization` now includes `hoursUsed`.

### Database changes

- None.

### Tests executed and results

- `pnpm type:check` passed.
- Unit tests: 47 suites / 283 tests passed.
- `pnpm build` passed.
- Live smoke: login token, `/health/live` 200, management dashboard 200 with `hoursUsed`, fleet list 200.

### Outstanding issues / blockers

- Local Redis, SMTP, and FCM remain unavailable.
- Telebirr live payout API, telematics hardware, and parts inventory remain recorded-reference/manual GPS.
- Changes are local and uncommitted.

### Integration notes for other teams

- **Frontend:** Accident forms must send the involved student; scheduling screens should only offer the trainer’s assigned vehicle after availability is recorded.
- **DevOps/data:** No new migration for this pass.

---

## 2026-12-30 — Skip Telebirr payout and GPS integration

- **Team/module:** Backend — fuel, attendance, safety
- **Developer:** Auto (agent)
- **Jira:** N/A
- **Agent/task:** Keep fuel as an in-system request/approval flow and skip GPS until there is time to integrate it.

### Summary of changes

- Weekly fuel allocations are usable immediately. Additional fuel is credited when registrar or management approves the trainer request. The company handles Telebirr payment outside the system.
- Attendance check-in, check-out, trainer verification, and early termination no longer require GPS.
- Accident reports can be submitted without GPS coordinates.

### Files created or modified

- `src/modules/fuel/fuel.service.ts`
- `src/modules/fuel/fuel.controller.ts`
- `src/modules/practical-training/attendance/attendance.service.ts`
- `src/modules/safety/dto/safety.dto.ts`
- `prisma/schema/dsims-safety.prisma`
- `prisma/schema/migrations/20261230190000_skip_gps_required/migration.sql`
- Attendance unit tests and this work log.

### API / interface changes

- Fuel pay endpoints remain optional for recording an external reference; they are no longer required before expenses or top-up credit.
- Accident create accepts reports without `gpsLat`/`gpsLng`.
- Attendance endpoints accept QR/session actions without latitude and longitude.

### Database changes

- `accident_reports.gpsLat` and `gpsLng` are optional.

### Tests executed and results

- `pnpm type:check` passed.
- Unit tests: 47 suites / 284 tests passed.
- Applied `20261230190000_skip_gps_required` on local PostgreSQL `5434`.

### Outstanding issues / blockers

- Live Telebirr payout and GPS/telematics remain out of scope.

### Integration notes for other teams

- **Frontend:** Trainers request fuel in the app; payment is handled by the company. Attendance and accident screens can omit GPS for now.
- **DevOps/data:** Apply `20261230190000_skip_gps_required`.

---

## 2027-01-01 — Fix pre-commit lint-staged failures

- **Team/module:** Backend — practical-training / tooling
- **Developer:** Antigravity (agent)
- **Jira:** N/A
- **Agent/task:** Fix ESLint parse error and Prettier SIGKILL blocking `git commit` pre-commit hook.

### Summary of changes

- Removed the stray `},` in `src/modules/practical-training/trainers/trainer.service.ts` around the `Prisma.TrainerProfileInclude` object literal.
- Added `.prettierignore` to exclude `prisma/generated/`, `dist/`, `coverage/`, `node_modules/`, and `uploads/` so `lint-staged` Prettier runs do not process generated Prisma client files and get `SIGKILL`ed.

### Files created or modified

- `src/modules/practical-training/trainers/trainer.service.ts`
- `.prettierignore` (created)
- `docs/agent-work-log.md`

### API / interface changes

- None.

### Database changes

- None.

### Tests executed and results

- `NODE_OPTIONS=--max-old-space-size=4096 pnpm type:check` — passed (default 2GB heap OOMed).
- `pnpm format:check` — passed.
- `pnpm test -- test/unit/modules/practical-training/trainer.service.spec.ts` — passed (1 suite, 8 tests).
- `pnpm lint-staged` — passed (227 staged files, Prettier + ESLint).
- `pnpm lint:check` across the entire repo OOMed at the default 2GB heap limit; `npx eslint src/modules/practical-training/trainers/trainer.service.ts` passed.

### Outstanding issues / blockers

- Full-repo `pnpm type:check` and `pnpm lint:check` require `NODE_OPTIONS=--max-old-space-size=4096` due to the size of the codebase and generated Prisma types.

### Integration notes for other teams

- **Frontend:** None.
- **DevOps/data:** None.

---

## 2027-01-01 — Fix pre-push OOM and unit test failures

- **Team/module:** Backend — tooling, approval, storage
- **Developer:** Antigravity (agent)
- **Jira:** N/A
- **Agent/task:** Resolve `husky` pre-push failures (`eslint .` / `nest build` heap OOM and 2 failing unit test suites).

### Summary of changes

- Updated `package.json` scripts (`build`, `lint`, `lint:check`, `lint:fix`, `type:check`) to pass `NODE_OPTIONS=--max-old-space-size=4096` so TypeScript, ESLint, and `nest build` do not exhaust the default 2 GB Node heap.
- Updated `src/modules/approval/approval.service.ts` (`create`) to validate the mutually exclusive `approverId` / `approvalWorkflowId` constraint before calling `resolveUserId`.
- Updated `test/unit/modules/storage/storage-save.service.spec.ts` to mock `usesS3` instead of the removed `isS3Available` method on `StorageConfigService`.

### Files created or modified

- `package.json`
- `src/modules/approval/approval.service.ts`
- `test/unit/modules/storage/storage-save.service.spec.ts`
- `docs/agent-work-log.md`

### API / interface changes

- None.

### Database changes

- None.

### Tests executed and results

- `pnpm run lint:check` (with 4 GB heap) — passed (0 errors, 104 warnings).
- `pnpm run test` — passed (49 suites, 311 tests).
- `pnpm run build` (with 4 GB heap) — passed.

### Outstanding issues / blockers

- None.

### Integration notes for other teams

- **Frontend:** None.
- **DevOps/data:** None.

---

## 2027-01-01 — Production fixes for the Registrar and Management portals

- **Team/module:** Backend — auth, enrollment, financial, practical training, operations, learning, documents, notifications
- **Developer:** Claude Code (agent)
- **Jira:** N/A
- **Agent/task:** Fix the backend problems found while integrating the Registrar and Management portals.

### Summary of changes

- **Student identity:** `User.id` (a Better Auth id, not a UUID) is accepted everywhere a user is referenced, and the student profile and enrollment are checked in the database for scheduling, waitlist, accidents and attendance.
- **Rate limits:** per user, per session and per account instead of one shared limit per IP.
- **Payments:** registrars see payment status and what still blocks activation, and record money received. Concurrent payments and refunds can no longer exceed the balance. Refunds count earlier refunds. A part payment no longer marks an installment as paid. An account without invoices reads `Unpaid`, not `Paid`.
- **Documents:** students see only their own, about-them or shared documents (before, any student could read all). Uploads can no longer write outside the upload folder.
- **Operations:** cancelling a work order releases the vehicle only when nothing else holds it. Transport authority submissions become `SUBMITTED` only after the mail provider accepted the email.
- **Notifications:** every channel reports `SENT`, `SKIPPED` or `FAILED`. Mail provider is configurable. Password reset works when one is configured.
- **Hardening:** `/health` returns 503 only for the database or storage and no longer shows driver messages; idempotency keys are per caller and freed after a failed request; audit records no longer keep new passwords or device and access tokens; temporary passwords use a secure generator; `isActive=false` list filters work.

### Files created or modified

- `src/auth`, `src/common`, `src/config`, `src/health`, `src/main.ts`, `src/app.module.ts`, `src/utils`
- `src/modules/`: `document`, `enrollment`, `financial/school-finance`, `financial/common`, `learning`, `mailer`, `maintenance`, `notification*`, `operations`, `organization` (new), `permission`, `practical-training`, `safety`, `storage`, `transport-authority`, `user`
- `prisma/schema`, `prisma/seed`, `prisma/generated`, `test/unit`, `test/e2e`, `test/integration` (new), `scripts`, `README.md`, `.env.example`, `docs/postman`

### API / interface changes

- New: `GET /enrollments/:id/payment-status`, `POST /enrollments/:id/payments`, `GET /financial/enrollments/payment-status`, `GET /students`, `GET|PATCH /students/:traineeProfileId`, `GET /branches`, `GET /branches/:id`, `GET /yards`, `GET /learning/exam-attempts`, `GET /documents/:id/download`, `GET /enrollments/:enrollmentId/documents/:documentId/download`, `DELETE /practical-training/trainers/:id`, `POST /practical-training/trainers/ratings`, `GET /practical-training/trainers/ratings/summary`, `GET /practical-training/trainers/:id/ratings`, `GET|PATCH /users/me/preferences`.
- Changed: `/health` status code (above). `PATCH /maintenance/work-orders/:id` refuses `COMPLETED` and `CLEARED`; use the `complete` and `clear` routes. Emailing a submission answers 503 without a mail provider and 502 when it refuses the message. `POST /notifications/bulk` returns per-channel results.

### Database changes

- Migration `20270101090000_production_backend_fixes`: email delivery columns on transport authority submissions, one rating per student and session, new permissions and grants. The unique rating index fails if duplicates already exist; check before deploying.
- Permission and bundle seeds updated to match.

### Tests executed and results

- `pnpm type:check`, `pnpm build`, `pnpm format:check`, `pnpm check:permission-metadata`, `prisma validate` — passed. `pnpm lint:check` — 0 errors, 105 warnings.
- `pnpm test` — passed (54 suites, 335 tests). `pnpm test:scripts` — passed (9 tests).
- `pnpm test:integration` (new; built server, isolated PostgreSQL 16, migrations and seed applied from scratch) — passed (15 tests).
- `pnpm test:e2e` — 9 of 10 suites and 37 of 38 tests passed. `financial.e2e-spec.ts` fails because Jest cannot load the ESM build of `better-auth`; it failed before this work too. Its endpoint is covered by the integration suite.
- One e2e assertion changed: `not-a-uuid` is no longer an invalid user id, so the test now sends a malformed id.

### Outstanding issues / blockers

- Better Auth's public sign-up route gives new accounts the `STAFF` bundle and ignores the registration setting. `POST /auth/register` always answers 400 (was so before this work). Both wait for a decision on who may register staff.
- Service-ready hours are not reported: no working-hours rule is defined.
- Only platform and super admins can remove trainers. Two-factor sign-in is not implemented.
- Real email, SMS, push, S3 and payment gateways were not exercised.

### Integration notes for other teams

- **Frontend:** use the endpoints above. Students need availability on file before a session can be booked. The forgot-password form calls an older route and there is no reset page yet.
- **DevOps/data:** set `CORS_ORIGINS` and `TRUST_PROXY`; run `npx prisma migrate deploy`; keep `LOCAL_UPLOAD_PATH` on a persistent volume or use S3. See `README.md` and `.env.example`.

---

## 2027-01-01 — Only admins create staff accounts

- **Team/module:** Backend — auth, admin, practical training
- **Developer:** Claude Code (agent)
- **Jira:** N/A
- **Agent/task:** Close public staff sign-up and restrict staff account creation to admins.

### Summary of changes

- Every new account starts with the `TRAINEE` bundle. Before, the account creation hook gave everyone `STAFF`.
- Public sign-up through Better Auth also creates the student profile and respects `allowRegistration`.
- `POST /auth/register` works again and creates students. It always failed because Better Auth rejects DTO class instances; it now gets a plain object.
- Creating staff, promoting admins and creating a new trainer account need the `ADMIN` or `SUPER_ADMIN` role in addition to the permission. Registrars held `system:users create` and could create admins.
- Admins choose the staff role when creating an account (`staffRole`).
- New admins get the matching bundle immediately instead of at the next seed.
- The seed never turns an account with a student profile into staff.

### Files created or modified

- `src/auth/auth.config.ts`, `auth.service.ts`, `auth.controller.ts`; `src/modules/admin/*`; `src/common/utils/assert-admin.util.ts` (new); `src/modules/practical-training/trainers/trainer.{controller,service}.ts`; `src/modules/document/document.service.ts` (comment)
- `prisma/seed/authority-bundle.seed.ts`, `demo-users.seed.ts`; migration below
- `test/unit/modules/admin/staff-account-creation.spec.ts` (new), `test/unit/modules/practical-training/trainer.service.spec.ts`, `test/integration/portals.integration.mjs`
- `README.md`, `docs/postman`, `scripts/generate-postman-collection.mjs`

### API / interface changes

- `POST /auth/register`: creates a student; 403 when registration is disabled.
- `POST /admins/users`: new optional `staffRole` (`staff`, `registrar`, `management`, `trainer`, `theory_teacher`, `approval_officer`); 400 together with an admin `role`.
- `POST /admins/users`, `POST /admins`, `PATCH /admins/:id`: 403 unless the caller is an admin. Only a super admin sets `isSuperAdmin`.
- `POST /practical-training/trainers` without `userId`: 403 unless the caller is an admin. With `userId` registrars can still use it.

### Database changes

- Migration `20270101120000_staff_accounts_admin_only` removes `system:users create` from the `REGISTRAR` bundle. Existing users are not changed.

### Tests executed and results

- `pnpm type:check`, `pnpm build`, `pnpm format:check`, `pnpm check:permission-metadata`, `prisma validate` — passed. `pnpm lint:check` — 0 errors, 105 warnings.
- `pnpm test` — passed (55 suites, 351 tests). `pnpm test:scripts` — passed (9 tests).
- `pnpm test:integration` — passed (18 tests, 3 of them new for this policy). Migration applied to an existing and a fresh isolated database; seed run twice.
- `pnpm test:e2e` — 37 of 38 tests passed; `financial.e2e-spec.ts` still cannot load the ESM build of `better-auth` (known, unrelated).

### Outstanding issues / blockers

- Accounts that signed up publicly earlier may still hold `STAFF` and need a manual review.
- No endpoint changes the staff role of an existing account.
- Disabling `allowRegistration` also blocks registrar walk-ins that need a new account (unchanged behaviour).

### Integration notes for other teams

- **Frontend:** the portal sign-up page now creates student accounts. The trainer form fails with 403 for registrars when it creates a new account.
- **DevOps/data:** run `npx prisma migrate deploy`.

---

## 2027-01-01 — Skip job queues when Redis is not configured

- **Team/module:** Backend — `src/modules/queue`
- **Developer:** agent
- **Jira:** N/A
- **Agent/task:** Stop the endless Redis connection errors in the Render deployment and diagnose its logs.

### Summary of changes

- The BullMQ queues are registered only when `REDIS_HOST` is set. Before, they fell back to `127.0.0.1:6379` and logged a refused connection on every retry. No code produces or consumes jobs yet, so nothing else changes.

### Files created or modified

- `src/modules/queue/queue.module.ts`, `src/app.module.ts`
- `test/unit/modules/queue/queue.module.spec.ts` (new)

### API / interface changes

- None for HTTP. `QueueModule` is now imported as `QueueModule.register()`.

### Database changes

- None.

### Tests executed and results

- `pnpm type:check`, `pnpm format:check`, `pnpm check:permission-metadata`, `pnpm build` — passed.
- Unit tests (`jest --config ./test/jest-unit.json --maxWorkers=1`) — passed (56 suites, 355 tests).
- `pnpm lint:check` — 0 errors, 105 warnings (same count as before).
- E2E and integration suites were not run. The change was not exercised against a real Redis or deployed.

### Outstanding issues / blockers

- The Render deployment first could not reach PostgreSQL. After a redeploy on 2027-01-01, `GET /api/v1/health` answers 200 with `database: ok`. Whether all migrations and the seed were applied there was not verified.
- `/health/live` does not check the database, so Render reports the service as live during a database outage.
- Uploads are stored on the local disk in that deployment and are lost on redeploy without a persistent disk or S3.

### Integration notes for other teams

- **Frontend:** None.
- **DevOps/data:** confirm that `npx prisma migrate deploy` and the seed ran on the Render database. Set `REDIS_HOST` only when a Redis instance exists. Code that injects a queue needs `REDIS_HOST` to be set.

---

## 2027-01-01 — Safe first super admin and staff role in the user list

- **Team/module:** Backend — `prisma/seed`, `src/modules/user`
- **Developer:** agent
- **Jira:** N/A
- **Agent/task:** Prepare the first production sign-in and support staff account creation in the admin portal.

### Summary of changes

- With `NODE_ENV=production` the seed refuses to create a super admin without `SUPER_ADMIN_EMAIL` and `SUPER_ADMIN_PASSWORD`, or with the development password. Before, it silently used the public default password.
- The address is stored and looked up in lower case. An address that belongs to another account is reported and left unchanged. The seed no longer prints the address.
- User lists include the staff role.

### Files created or modified

- `prisma/seed/super-admin.seed.ts`, `src/modules/user/user.repository.ts`, `.env.example`, `README.md`
- `test/unit/prisma/seed/super-admin.seed.spec.ts` (new)

### API / interface changes

- `GET /users` and `GET /admins/users`: each row has `authorityBundle: { name, slug } | null`.

### Database changes

- None. Seed behaviour as above.

### Tests executed and results

- `pnpm test` — passed (58 suites, 373 tests), run on the combined working tree with the entries dated the same day.
- `pnpm type:check`, `pnpm format:check`, `pnpm check:permission-metadata` — passed. `pnpm lint:check` — 0 errors, 105 warnings.
- `pnpm build` — passed.
- E2E and integration suites were not run. The seed was not run against a real PostgreSQL in this verification pass.

### Outstanding issues / blockers

- Trainers created with `POST /practical-training/trainers` have no password and cannot sign in. Trainers created with `POST /admins/users` can sign in but have no trainer profile until one is added with `userId`.
- Running the full seed again resets starter packages, the promo code, currencies, provider settings and starter lessons.

### Integration notes for other teams

- **Frontend:** show `authorityBundle.name` as the role; `role` is `USER` for all non-admin staff.
- **DevOps/data:** see "First super admin" in `README.md`.

---

## 2027-01-01 — Admin-only account administration and unit test timeout

- **Team/module:** Backend — `src/modules/admin`, `test`
- **Developer:** agent
- **Jira:** N/A
- **Agent/task:** Stop non-admins from changing their own access, and stop a slow machine from failing the pre-push unit tests.

### Summary of changes

- Changing a role, assigning custom roles, changing status, verifying an email and restoring an account now require an admin in the service. The permission layer lets everyone update their own user record, so it did not cover these on its own.
- The unit test timeout is 30 seconds instead of the 5 second default. The attendance QR code test timed out once during a pre-push run that took 662 seconds; alone it passes in 390 ms.

### Files created or modified

- `src/modules/admin/admin-user.controller.ts`, `src/modules/admin/admin-user.service.ts`
- `test/integration/portals.integration.mjs`, `test/jest-unit.json`
- `test/unit/modules/admin/account-administration.spec.ts` (new)

### API / interface changes

- The role, custom roles, status, email verification and restore operations under `/admins/users/:id` answer 403 to non-admins, including on their own account. Request and response shapes are unchanged.

### Database changes

- None.

### Tests executed and results

- `pnpm test` — passed (58 suites, 373 tests), run on the combined working tree with the entries dated the same day.
- `pnpm type:check`, `pnpm format:check`, `pnpm check:permission-metadata` — passed. `pnpm lint:check` — 0 errors, 105 warnings.
- `pnpm build` — passed.
- E2E and integration suites were not run, so the new integration assertions are unverified.

### Outstanding issues / blockers

- None.

### Integration notes for other teams

- **Frontend:** offer these account actions to admins only.
- **DevOps/data:** None.
