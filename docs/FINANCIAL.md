# Financial module

This document describes how the financial domain is structured in NestJS, how payment webhooks are verified, and which environment variables apply.

## Module graph

The root [`FinancialModule`](../src/modules/financial/financial.module.ts) composes four submodules:

| Submodule | Role |
|-----------|------|
| [`FinancialWalletsModule`](../src/modules/financial/financial-wallets.module.ts) | User/admin/platform wallet HTTP surface, exports, notifications, rate limits, sharing. |
| [`FinancialCatalogModule`](../src/modules/financial/financial-catalog.module.ts) | Currency, fee rules, financial settings, Chapa banks list, payment provider config, Stripe/Chapa SDK services. |
| [`FinancialLedgerOpsModule`](../src/modules/financial/financial-ledger-ops.module.ts) | Invoices, financial transactions, payouts, top-ups, receipts, payout bank accounts, **settlement**, and **webhook event persistence** (`WebhookEventService`). |
| [`FinancialWebhooksModule`](../src/modules/financial/financial-webhooks.module.ts) | Public and admin webhook controllers + `FinancialWebhookService`. |

```mermaid
flowchart TB
  subgraph wallets [FinancialWalletsModule]
    WC[Wallet controllers]
    WS[WalletService]
  end
  subgraph catalog [FinancialCatalogModule]
    CC[Currency settings providers]
  end
  subgraph ledger [FinancialLedgerOpsModule]
    LO[Invoices payouts topups]
    ST[SettlementService]
    WE[WebhookEventService]
  end
  subgraph webhooks [FinancialWebhooksModule]
    WH[FinancialWebhooksController]
    FWS[FinancialWebhookService]
  end
  webhooks --> ledger
  webhooks --> wallets
  webhooks --> catalog
  ledger --> wallets
  ledger --> catalog
```

### Coupling note

`FinancialWebhooksModule` imports **`FinancialLedgerOpsModule`** so `FinancialWebhookService` can use `SettlementService` and `WebhookEventService`. That pulls a larger provider graph into the webhook slice than a hypothetical “settlement-only” micro-module would. This is intentional to avoid circular providers between invoices, settlement, and wallets. A future refactor could extract a narrow `FinancialSettlementModule` that exports only settlement + webhook-event services once dependency direction is clear.

## Environment variables

| Variable | Purpose |
|----------|---------|
| `CHAPA_SECRET_KEY` | Bearer token for Chapa REST API (`initialize`, `verify`, banks). |
| `CHAPA_WEBHOOK_SECRET` | Shared secret for **HMAC-SHA256** verification of Chapa webhook bodies (hex digest in `Chapa-Signature` header). |
| `STRIPE_SECRET_KEY` | Stripe API secret. |
| `STRIPE_WEBHOOK_SECRET` | Stripe webhook signing secret. |
| `STRIPE_WEBHOOK_SKIP_VERIFY` | **Development only**: when `true`, skips Stripe signature verification (see [`Env.stripeWebhookSkipVerify`](../src/utils/env.ts)). Never enable in production. |
| `FINANCIAL_PUBLIC_BASE_URL` | Public base URL for payment callbacks (fallback: `MEDIA_URL` / `BASE_URL`). |

## Webhook behavior

### Chapa payment notification (`POST` / `financial/webhooks/chapa/webhook`, alias `/chapa`)

- Body must include `trx_ref` (see [`ChapaTrxWebhookDto`](../src/modules/financial/webhook/dto/chapa-trx-webhook.dto.ts)).
- When **`CHAPA_WEBHOOK_SECRET` is set**, the request must include header **`Chapa-Signature`**: hex-encoded **HMAC-SHA256** of the **raw** JSON body (same algorithm as transfer approval). The [`resolveChapaPaymentWebhookSecurity`](../src/modules/financial/webhook/chapa-webhook-security.util.ts) helper sets `signatureValid` on stored [`webhookEvent`](../src/modules/financial/webhook/webhook-event.service.ts) rows to `true` only when the HMAC matches.
- **Production** without `CHAPA_WEBHOOK_SECRET`: the handler is **rejected** (no unauthenticated settlement path).
- **Non-production** without secret: handler may run for local testing, but **`signatureValid` is stored as `false`** (cryptographically unverified).

### Chapa browser return (`GET` / `financial/webhooks/chapa/callback`)

- Optional `trx_ref` query param. There is **no** `Chapa-Signature` on typical browser redirects; processing uses **server-side** `verifyTransaction` inside [`handleChapaTrxRef`](../src/modules/financial/webhook/financial-webhook.service.ts). This path does not write `webhookEvent` rows via `executeWithRetry`.

### Chapa transfer approval (`POST` / `chapa/transfer-approval`)

- Documented in Swagger: HMAC verification via [`resolveChapaTransferWebhookSecurity`](../src/modules/financial/webhook/chapa-webhook-security.util.ts) (same secret as payment webhooks).

### Stripe (`POST` / `financial/webhooks/stripe`)

- Uses Stripe SDK construct event with `Stripe-Signature`; behavior controlled by `STRIPE_WEBHOOK_SKIP_VERIFY` in non-production only.

### Idempotency

- **Webhooks:** [`WebhookEventService.executeWithRetry`](../src/modules/financial/webhook/webhook-event.service.ts) upserts on `(providerSlug, externalEventId)` and skips handlers when status is already `SUCCESS`.
- **User-initiated mutations** (checkout, top-up create, etc.): the global `Idempotency-Key` header is allowed by CORS in [`main.ts`](../src/main.ts); **application-level idempotency** for financial writes can be added per endpoint (e.g. store key + route hash + user id) when product requirements demand it.

## Related code

- Ledger posting: [`wallet-ledger.service.ts`](../src/modules/financial/wallet/wallet-ledger.service.ts)
- Post-payment settlement: [`settlement.service.ts`](../src/modules/financial/settlement/settlement.service.ts)
- Static pairing check (permission pattern unrelated): `pnpm check:permission-metadata`
