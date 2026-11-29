# Contributing

## Prerequisites

- Node `>=20.19.0`
- pnpm `8.15.5`

## Local Setup

1. `pnpm install`
2. `cp .env.example .env`
3. `pnpm env:check`
4. `pnpm prisma:generate`
5. `pnpm prisma:migrate`

## Development Workflow

- Run: `pnpm start:dev`
- Validate before pushing:
  - `pnpm format:check`
  - `pnpm lint:check`
  - `pnpm type:check`
  - `pnpm test`
  - `pnpm test:e2e`

## Repository hygiene

- **E2E tests** live under `test/e2e/` and should be committed when you add or change coverage.
- **Uploads:** Never commit user files under `uploads/` (including `uploads/docs/`). The tree is gitignored except `uploads/.gitkeep`.
- **Naming:** Use `APP_NAME` in `.env` for the logical service name (default matches `package.json`). Clone folder names are arbitrary.

## Commit Convention

Commit messages are validated with Conventional Commits (commitlint).

Examples:

- `feat(auth): add refresh token rotation`
- `fix(permission): deny missing metadata in strict mode`
- `chore(ci): add sbom artifact generation`

## Adding Modules

- Prefer the generator: `pnpm gen:module <ModelName>`
- Register new module in `src/app.module.ts`
- Add permissions and policy metadata for protected endpoints
- Add API docs for request/response DTOs
