# ADR 0004: Prisma multi-file schema

- Status: Accepted
- Date: 2026-05-06

## Context

The template includes multiple domains and frequent schema evolution.

## Decision

Use Prisma multi-file schema under `prisma/schema/` and keep migrations in `prisma/schema/migrations/`.

## Consequences

- Cleaner domain ownership per schema file.
- Requires consistent tooling scripts with `--schema=./prisma/schema`.
