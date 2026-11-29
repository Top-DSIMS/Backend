# ADR 0002: Better Auth for sessions

- Status: Accepted
- Date: 2026-05-06

## Context

The template needs pragmatic auth with JWT/session support and clean Nest integration.

## Decision

Use Better Auth and mount its handler under `/api/v1/auth/better-auth`.

## Consequences

- Fast implementation of register/login/session flows.
- Requires explicit wrapping for rate limiting and response-cookie propagation.
