# ADR 0001: Fastify over Express

- Status: Accepted
- Date: 2026-05-06

## Context

This backend template targets high-throughput APIs and low overhead request handling.

## Decision

Use NestJS with `@nestjs/platform-fastify` as the default HTTP adapter.

## Consequences

- Better baseline throughput and memory profile than Express.
- Requires Fastify-specific middleware/plugins for some integrations.
