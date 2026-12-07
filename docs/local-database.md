# Local PostgreSQL database

The development database is a project-local PostgreSQL 16 cluster. It does not use the
system-wide cluster on port 5432, and its data lives in `Backend/.pgdata/` (gitignored).

## Connection

```
DATABASE_URL=postgresql://postgres:postgres@localhost:5434/top_ds_ims?schema=public
```

Put that line in `Backend/.env` (it matches the default already shown in `.env.example`).

| Setting  | Value        |
| -------- | ------------ |
| Host     | `localhost`  |
| Port     | `5434`       |
| Database | `top_ds_ims` |
| User     | `postgres`   |
| Password | `postgres`   |

These credentials are for local development only. Never reuse them outside this machine.

## Start / stop

```bash
# start (run from Backend/)
/usr/lib/postgresql/16/bin/pg_ctl -D .pgdata -l .pgdata/server.log \
  -o "-p 5434 -k /tmp -c listen_addresses=localhost" start

# check status
/usr/lib/postgresql/16/bin/pg_ctl -D .pgdata status

# stop
/usr/lib/postgresql/16/bin/pg_ctl -D .pgdata stop
```

The cluster is not registered as a system service, so it must be started again after a reboot.

## Schema and seed

Migrations and seed data are already applied. To re-run them:

```bash
pnpm prisma:migrate   # apply pending migrations
pnpm prisma:seed      # idempotent seed (roles, permissions, demo users)
```

`pnpm prisma:seed` reads `DATABASE_URL` plus `BETTER_AUTH_SECRET` / `BETTER_AUTH_URL` from `.env`.

## Demo users

Seeded only when `NODE_ENV` is not `production`. Passwords are defined in
`prisma/seed/demo-users.seed.ts`.

| Email                     | Role / custom role     |
| ------------------------- | ---------------------- |
| `admin@top-ds-ims.local`  | ADMIN / `admin`        |
| `pm@top-ds-ims.local`     | USER / project-manager |
| `dev1@top-ds-ims.local`   | USER / team-member     |
| `dev2@top-ds-ims.local`   | USER / team-member     |
| `viewer@top-ds-ims.local` | USER / viewer          |

## Reset

```bash
pnpm prisma:migrate reset   # drops and recreates the schema, then seeds
```

To discard everything including the cluster itself, stop it and delete `.pgdata/`.
