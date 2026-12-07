# Backend — Learning (LMS) Progress

> Personal progress document for **STORY-04-01-BE**.
> Update the checkboxes manually as tasks are verified.

## Jira story details

| Field      | Value                                                                                |
| ---------- | ------------------------------------------------------------------------------------ |
| Epic       | EPIC-04 — Learning (LMS)                                                             |
| Story      | STORY-04-01-BE                                                                       |
| Title      | Backend — Trainee can study courses and track progress                               |
| Sprint     | 2                                                                                    |
| Developer  | Ruth Seifu                                                                           |
| Branch     | `backend/ruth`                                                                       |
| Acceptance | 1. Staff can publish basic course content. 2. Trainee progress is saved and visible. |

## Implementation objectives

- [x] Expose staff course CRUD and explicit publish/unpublish transitions.
- [x] Expose module and lesson management with stable `sortOrder` and publication status.
- [x] Persist trainee lesson progress in PostgreSQL with one row per (lesson, trainee).
- [x] Enforce trainee ownership of progress and published-only access to learning content.
- [x] Reuse the project's NestJS + Prisma + Better Auth + authority-bundle permission architecture.
- [x] Add permission resources and grants via the existing seed files.
- [x] Write unit and HTTP-level tests using the existing Jest setup.
- [x] Add frontend-facing API documentation (below).
- [ ] Frontend integration verified end-to-end against a live database (blocked: no local PostgreSQL in this environment).

## Planned tasks

- [x] Inspect existing schema, auth, permissions, error handling, and enrollment module conventions.
- [x] Confirm the LMS tables (`courses`, `modules`, `lessons`, `lesson_progress`) already exist.
- [x] Add `learning:courses`, `learning:content`, `learning:progress` permission resources.
- [x] Grant LMS permissions to `PLATFORM_ADMIN`, `STAFF`, `TRAINEE` and `REGISTRAR` bundles.
- [x] Implement courses (create/read/list/update/publish/unpublish).
- [x] Implement modules (create/list/update with ordering).
- [x] Implement lessons (create/list/read/update with ordering and text/video-ready fields).
- [x] Implement progress (start/complete/my progress/course completion/staff view).
- [x] Register `LearningModule` in `AppModule`.
- [x] Add service tests and HTTP authorization/validation tests.
- [x] Run typecheck and tests, capture actual results.
- [x] Write progress document and shared agent work log.

## Completed tasks

- [x] Reused the existing Prisma models in `prisma/schema/dsims-learning.prisma` — **no schema or migration change was required**.
- [x] Built `src/modules/learning` with four controllers, four services, DTOs and shared constants.
- [x] Added `learning:*` permission resources and bundle grants in the idempotent seed files.
- [x] Enforced published-only content visibility for trainees at every level (course → module → lesson).
- [x] Enforced progress ownership using the session user's `TraineeProfile`, with a staff-only cross-trainee read path.
- [x] Added completion percentage calculation from **published module/lesson** content only.
- [x] Added docs and shared work log entry.

## Current implementation status

Feature-complete for the Sprint 2 thin LMS slice. Code compiles/lints/tests only as reported in
"Tests executed" below. The database migration is already present from the earlier DSIMS domain work;
the only database-adjacent action is re-running the permission seed to load the new LMS grants.

## Files created

```
src/modules/learning/
├── learning.module.ts
├── shared/learning.constants.ts
├── courses/
│   ├── course.controller.ts
│   ├── course.service.ts
│   └── dto/{create-course,update-course,list-courses-query}.dto.ts
├── content/
│   ├── module.controller.ts
│   ├── module.service.ts
│   ├── lesson.controller.ts
│   ├── lesson.service.ts
│   └── dto/{create-module,update-module,create-lesson,update-lesson}.dto.ts
└── progress/
    ├── progress.controller.ts
    ├── progress.service.ts
    └── dto/my-progress-query.dto.ts

test/unit/modules/learning/course.service.spec.ts
test/unit/modules/learning/content.service.spec.ts
test/unit/modules/learning/progress.service.spec.ts
test/e2e/learning.e2e-spec.ts
docs/progress/backend-learning-progress.md
```

## Files modified

```
src/app.module.ts                  # register LearningModule
prisma/seed/permissions.seed.ts    # learning:* resources + custom-role grants
prisma/seed/authority-bundle.seed.ts # grants for PLATFORM_ADMIN, STAFF, TRAINEE, REGISTRAR
docs/agent-work-log.md             # shared entry appended
```

## API endpoints implemented

Base path: `/api/v1`. All endpoints require a valid Better Auth session.
"Resource:action" refers to `@RequirePermission` / authority-bundle grants.
Success bodies are wrapped by the global `TransformInterceptor` (`{ success, data, statusCode, timestamp }`);
error bodies follow `HttpExceptionFilter` (`{ success:false, statusCode, message, error, correlationId? }`).

### Courses

| Method | Endpoint                          | Required permission       | Request body / query                                              | Success                                            | Errors                          |
| ------ | --------------------------------- | ------------------------- | ----------------------------------------------------------------- | -------------------------------------------------- | ------------------------------- |
| POST   | `/learning/courses`               | `learning:courses:create` | `{ title, licenseClass, language?, description?, version? }`      | 201 course                                         | 400 validation, 401, 403        |
| GET    | `/learning/courses`               | `learning:courses:list`   | `?status&licenseClass&language&search&limit&offset` (limit ≤ 100) | 200 `{ data, total, limit, offset }`               | 400, 401, 403                   |
| GET    | `/learning/courses/:id`           | `learning:courses:read`   | —                                                                 | 200 course with `modules[]` and nested `lessons[]` | 400 invalid UUID, 404, 401, 403 |
| PATCH  | `/learning/courses/:id`           | `learning:courses:update` | `{ title?, licenseClass?, language?, description?, version? }`    | 200 updated course                                 | 400, 404, 401, 403              |
| PATCH  | `/learning/courses/:id/publish`   | `learning:courses:update` | —                                                                 | 200 course with `status = PUBLISHED`               | 404, 401, 403                   |
| PATCH  | `/learning/courses/:id/unpublish` | `learning:courses:update` | —                                                                 | 200 course with `status = DRAFT`                   | 404, 401, 403                   |

Trainees only ever receive `PUBLISHED` courses; a `status=DRAFT` query is ignored for them.

### Modules

| Method | Endpoint                              | Required permission       | Request body                                | Success                            | Errors                                           |
| ------ | ------------------------------------- | ------------------------- | ------------------------------------------- | ---------------------------------- | ------------------------------------------------ |
| POST   | `/learning/courses/:courseId/modules` | `learning:content:create` | `{ title, sortOrder?, status?, language? }` | 201 module                         | 400, 404 course, 401, 403                        |
| GET    | `/learning/courses/:courseId/modules` | `learning:content:list`   | —                                           | 200 modules ordered by `sortOrder` | 404 (unknown/draft course for trainee), 401, 403 |
| PATCH  | `/learning/modules/:id`               | `learning:content:update` | `{ title?, sortOrder?, status? }`           | 200 updated module                 | 400, 404, 401, 403                               |

When `sortOrder` is omitted, new modules are appended after the current maximum.

### Lessons

| Method | Endpoint                              | Required permission       | Request body                                                                                | Success                            | Errors                                                |
| ------ | ------------------------------------- | ------------------------- | ------------------------------------------------------------------------------------------- | ---------------------------------- | ----------------------------------------------------- |
| POST   | `/learning/modules/:moduleId/lessons` | `learning:content:create` | `{ title, contentType?, body?, contentUrl?, language?, durationMin?, sortOrder?, status? }` | 201 lesson                         | 400, 404 module, 401, 403                             |
| GET    | `/learning/modules/:moduleId/lessons` | `learning:content:list`   | —                                                                                           | 200 lessons ordered by `sortOrder` | 404 (unpublished module/course for trainee), 401, 403 |
| GET    | `/learning/lessons/:id`               | `learning:content:read`   | —                                                                                           | 200 lesson + module/course context | 400, 404, 401, 403                                    |
| PATCH  | `/learning/lessons/:id`               | `learning:content:update` | same fields as create, all optional                                                         | 200 updated lesson                 | 400, 404, 401, 403                                    |

`contentType` is free-form (`text`, `video`, `pdf`, `quiz`, future `diagram`, `flashcard`), and
`contentUrl`/`body`/`language`/`durationMin` keep the model extensible for future media and multilingual lessons.
When `status` is omitted a lesson inherits the parent module's status; when `language` is omitted it inherits
the course language.

### Trainee progress

| Method | Endpoint                                        | Required permission        | Request body / query                   | Success                                                | Errors                                                     |
| ------ | ----------------------------------------------- | -------------------------- | -------------------------------------- | ------------------------------------------------------ | ---------------------------------------------------------- |
| POST   | `/learning/lessons/:lessonId/start`             | `learning:progress:update` | —                                      | 201 progress row (idempotent upsert)                   | 400, 403 no trainee profile, 404 lesson not published, 401 |
| POST   | `/learning/lessons/:lessonId/complete`          | `learning:progress:update` | —                                      | 201 progress row (`completed=true`, `progressPct=100`) | same as start                                              |
| GET    | `/learning/progress/me`                         | `learning:progress:read`   | `?courseId&limit&offset` (limit ≤ 100) | 200 `{ data, total, limit, offset }`                   | 400, 403, 401                                              |
| GET    | `/learning/progress/me/courses/:courseId`       | `learning:progress:read`   | —                                      | 200 completion summary (see below)                     | 400, 404, 403, 401                                         |
| GET    | `/learning/trainees/:traineeProfileId/progress` | `learning:progress:read`   | `?courseId&limit&offset`               | 200 `{ traineeProfileId, data, total, …, summary }`    | 400, 403 other trainee, 404, 401                           |

Course completion response:

```json
{
  "courseId": "…",
  "courseTitle": "Theory of Driving",
  "totalLessons": 4,
  "completedLessons": 2,
  "startedLessons": 3,
  "completionPct": 50,
  "modules": [
    {
      "moduleId": "…",
      "title": "Road signs",
      "totalLessons": 2,
      "completedLessons": 2,
      "completionPct": 100
    }
  ],
  "lessons": [
    {
      "lessonId": "…",
      "title": "Stop signs",
      "moduleId": "…",
      "sortOrder": 0,
      "completed": true,
      "progressPct": 100,
      "lastAccessedAt": "2026-12-02T10:00:00.000Z",
      "completedAt": "2026-12-02T10:05:00.000Z"
    }
  ]
}
```

Notes:

- Progress is derived from the authenticated session. There is no trainee id in start/complete requests, so a
  trainee cannot write another trainee's progress.
- `GET /learning/trainees/:id/progress` additionally requires the caller to be that trainee **or** to hold
  `learning:courses:update` (staff).
- Starting or completing an unpublished lesson, module or course returns `404`.
- Only `PUBLISHED` course/module/lesson content counts toward completion percentages.

## Database changes

**No migration was added.** The following tables already exist in
`prisma/schema/migrations/20261130120000_dsims_domain/migration.sql` and are used unchanged:

| Table             | Key constraints / indexes used                                                                                         |
| ----------------- | ---------------------------------------------------------------------------------------------------------------------- |
| `courses`         | PK `id`, unique `referenceId`, index `(licenseClass, status)`, soft delete via `deletedAt`                             |
| `modules`         | FK `courseId → courses.id ON DELETE CASCADE`, index `(courseId, sortOrder)`                                            |
| `lessons`         | FK `moduleId → modules.id ON DELETE CASCADE`, index `(moduleId, sortOrder)`, unique `referenceId`                      |
| `lesson_progress` | FKs `lessonId`, `traineeProfileId` (both cascade), **unique `(lessonId, traineeProfileId)`**, index `traineeProfileId` |

Data-level change (not schema): new `permission_resources` rows and `authority_permissions` grants, applied via the
idempotent seed — run `pnpm prisma:seed`.

## Tests executed

`pnpm` is not on PATH in this environment, so the scripts were run through the equivalent local binaries
(`npx tsc --noEmit`, `npx jest --config …`). Exit codes were captured through a pipe to confirm the real status.

| Command                                            | Result                                                                                                                                                                                                                                                  |
| -------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `npx tsc --noEmit`                                 | **FAIL (exit 2)** — 1 error, pre-existing and outside this module: `test/unit/common/guards/permission.guard.spec.ts:38` session fixture is missing `onboardingCompleted` and `hasTraineeProfile`. The learning module and its tests typecheck cleanly. |
| `npx jest --config ./test/jest-unit.json learning` | **PASS** — 3 suites, 25 tests passed.                                                                                                                                                                                                                   |
| `npx jest --config ./test/jest-e2e.json learning`  | **PASS** — 1 suite, 8 tests passed.                                                                                                                                                                                                                     |
| `node scripts/check-permission-guard-metadata.mjs` | **PASS** — `check-permission-guard-metadata: ok`.                                                                                                                                                                                                       |
| `npx prettier --check` on the new files            | Initially **FAIL** (11 files); fixed with `prettier --write`; both test suites rerun green afterwards.                                                                                                                                                  |

Fixes made while verifying:

- `test/unit/modules/learning/progress.service.spec.ts`: the fake Prisma object was passed directly to `ProgressService`,
  which reads `this.prisma.client`, so 9 tests failed with `Cannot read properties of undefined (reading 'traineeProfile')`.
  The fake is now wrapped as `{ client }`, and `$transaction` has an explicit `Promise<unknown>` return type to stop
  circular inference (`TS7022`/`TS7024`).
- Prettier formatting applied to the new learning source and test files.

Remaining typecheck failure (`permission.guard.spec.ts`) is **not** caused by this story and was left untouched; it
should be fixed by the auth/guards owner (add the two missing session fields to the fixture).

Test coverage written:

1. Staff can create a course — `course.service.spec.ts`.
2. Staff can publish a course — `course.service.spec.ts` + HTTP publish allows authorized staff.
3. Unauthorized users cannot publish — `learning.e2e-spec.ts` (403, service not called).
4. Staff can create modules and lessons — `content.service.spec.ts`.
5. Trainees retrieve published courses/content only — `course.service.spec.ts`, `content.service.spec.ts`.
6. Trainees can start and complete lessons — `progress.service.spec.ts`.
7. Progress persists across requests — in-memory fake via `start` → `getMyProgress` → `complete`.
8. Trainees cannot access another trainee's progress — `progress.service.spec.ts` (403) + own-scoped list.
9. Invalid requests return errors — `learning.e2e-spec.ts` (missing/extra fields, malformed UUIDs → 400).

## Blockers and unresolved decisions

- **Typecheck is red repo-wide** because of the stale session fixture in `test/unit/common/guards/permission.guard.spec.ts`
  (missing `onboardingCompleted` / `hasTraineeProfile`); unrelated to this module, see "Tests executed".
- **No live PostgreSQL** was available in the implementation environment, so the full stack was not exercised
  against a real database; service tests use a deterministic in-memory fake and HTTP tests stub services.
  Run `pnpm prisma:migrate && pnpm prisma:seed` against a dev database to verify end-to-end.
- **Seed must be re-run** before staff/trainees receive the new `learning:*` permissions in a deployed environment.
- **Publish cascade:** publishing a course does not automatically publish its modules/lessons. Staff must set
  module/lesson `status` to `PUBLISHED` (lessons inherit the module status on creation). Decide whether a later
  sprint should cascade publication down the course tree.
- **Unpublish → DRAFT** (rather than `ARCHIVED`). `ARCHIVED` remains available in the enum and on module/lesson
  update, but no dedicated archive endpoint was added.
- **Enrollment gating:** any authenticated trainee with `learning:progress:*` can study any published course.
  Course↔license-class enrollment eligibility was intentionally not enforced in this thin sprint-2 slice.

## Next steps

- [ ] Re-run seed in dev/staging and smoke-test with a real staff and trainee account.
- [ ] Verify Swagger at `/api/docs` shows the new `Learning — *` tags.
- [ ] Confirm frontend request/response shapes against this document; add examples to the Postman collection.
- [ ] Decide on publish cascade and on enrollment-based course access in a later story.
- [ ] Add media upload/attachment wiring for video/PDF lesson content.
