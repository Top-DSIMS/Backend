# ADR 0005: Financial domain sub-module split

- Status: Accepted
- Date: 2026-05-06

## Context

The financial domain has broad responsibilities and many endpoints.

## Decision

Keep a top-level `FinancialModule` that composes smaller focused modules (`financial-catalog`, `financial-ledger-ops`, `financial-wallets`, `financial-webhooks`).

## Consequences

- Better testability and ownership boundaries.
- Requires careful export/import wiring for shared providers.
