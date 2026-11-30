# MoWSA Sync Pro – Prisma setup

## Overview

- **Multi-file schema** under `prisma/schema/` (Prisma 7).
- **PostgreSQL** via `DATABASE_URL` in `.env`.
- **UUID** primary keys; **createdAt/updatedAt** on all models; explicit **join tables** for many-to-many.

## Schema layout

| File                         | Contents |
| ---------------------------- | -------- |
| `schema/schema.prisma`       | `generator`, `datasource`, `SystemSettings` |
| `schema/enum.prisma`         | Shared enums (`Role`, `PermissionScope`, `NotificationChannel`, …) |
| `schema/user.prisma`         | `User`, `Address`, `Security`, `UserPreferences`, `AuditLog`, `Group`, `UserGroup` |
| `schema/auth.prisma`         | Better Auth: `Session`, `Token`, `Account`, `Verification`, `Jwks` |
| `schema/permission.prisma`   | ABAC/RBAC: `Policy`, `PermissionResource`, `CustomRole`, `AuthorityBundle`, … |
| `schema/admin.prisma`        | `Admin` |
| `schema/announcement.prisma` | `Announcement`, `AnnouncementRead` |
| `schema/approval.prisma`     | `ApprovalRequest`, workflows, stages, events |
| `schema/document.prisma`     | `Document`, `DocumentVersion`, `DocumentShare`, `DocumentFolder` |
| `schema/notification.prisma` | `Notification` (in-app + channel metadata) |

## Commands (use schema directory)

```bash
pnpm prisma:generate   # Generate Prisma Client
pnpm prisma:migrate    # Create and apply migrations (dev)
pnpm prisma:studio     # Open Prisma Studio
pnpm prisma:push       # Push schema without migrations (prototyping)
```

All scripts pass `--schema=./prisma/schema` so the multi-file folder is used.

## Environment

In `.env`:

```env
DATABASE_URL="postgresql://USER:PASSWORD@HOST:PORT/DATABASE?schema=public"
```

Example (from your existing DB\_\* vars):

```env
DATABASE_URL="postgresql://postgres:postgres@localhost:5434/top_ds_ims?schema=public"
```

## Manual steps

1. **First time / new clone**
   - Copy `.env.example` to `.env` (if you add one) and set `DATABASE_URL`.
   - Run `pnpm install` then `pnpm prisma:generate`.
   - If the DB already exists and is empty: `pnpm prisma:migrate` to apply migrations.
   - If the DB is managed elsewhere: run the SQL from `prisma/schema/migrations/` as needed instead of `migrate`.

2. **After pulling schema or migration changes**
   - `pnpm prisma:generate`
   - `pnpm prisma:migrate` (to apply new migrations in dev).

3. **Production**
   - Run migrations via your deployment pipeline:  
     `prisma migrate deploy --schema=./prisma/schema`
   - Do not use `migrate dev` in production.

4. **Node version**
   - Prisma 7.x requires Node 20.19+, 22.12+, or 24+ (see `package.json` `engines`).

## Initial migration

The baseline migration is `prisma/schema/migrations/20260328120000_init/migration.sql`. To apply on another database, run:

```bash
pnpm prisma migrate deploy --schema=./prisma/schema
```
