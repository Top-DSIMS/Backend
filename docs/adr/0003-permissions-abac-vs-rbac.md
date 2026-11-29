# ADR 0003: Permission-first authz with ABAC support

- Status: Accepted
- Date: 2026-05-06

## Context

APIs need scalable authorization beyond static role checks.

## Decision

Use `PermissionGuard` + `@RequirePermission` as the primary model, with ABAC support in the permission engine and selective RBAC compatibility where needed.

## Consequences

- Fine-grained access control for domain resources.
- Requires metadata discipline and CI checks to avoid under-protected routes.
