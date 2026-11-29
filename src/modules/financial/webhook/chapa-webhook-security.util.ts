import { createHmac, timingSafeEqual } from 'crypto';

export type ChapaPaymentWebhookSecurity = {
  /** When false, do not run settlement / verify handlers. */
  allowHandler: boolean;
  /** True only when HMAC-SHA256(secret, rawBody) matched the Chapa-Signature header. */
  signatureValid: boolean;
};

/**
 * Verifies `Chapa-Signature` as hex-encoded HMAC-SHA256 of the raw body (same scheme as transfer approval).
 */
export function chapaHmacHexMatches(
  rawBody: string,
  secret: string,
  headerSig: string | undefined,
): boolean {
  if (!secret || !headerSig?.trim()) return false;
  const expected = createHmac('sha256', secret)
    .update(rawBody, 'utf8')
    .digest('hex');
  const sig = headerSig.trim();
  try {
    const a = Buffer.from(expected, 'utf8');
    const b = Buffer.from(sig, 'utf8');
    if (a.length !== b.length) return false;
    return timingSafeEqual(a, b);
  } catch {
    return false;
  }
}

/**
 * Payment webhooks (POST with trx_ref): require verified HMAC when CHAPA_WEBHOOK_SECRET is set;
 * in production without a secret, reject; in non-production without a secret, allow handler but audit as unverified.
 */
export function resolveChapaPaymentWebhookSecurity(params: {
  rawBody: string;
  headerSig: string | undefined;
  webhookSecret: string;
  nodeEnv: string;
  warn: (msg: string) => void;
}): ChapaPaymentWebhookSecurity {
  const { rawBody, headerSig, webhookSecret, nodeEnv, warn } = params;
  if (webhookSecret) {
    const ok = chapaHmacHexMatches(rawBody, webhookSecret, headerSig);
    return { allowHandler: ok, signatureValid: ok };
  }
  if (nodeEnv === 'production') {
    return { allowHandler: false, signatureValid: false };
  }
  warn(
    'CHAPA_WEBHOOK_SECRET not set; accepting Chapa payment webhook without cryptographic verification (non-production only)',
  );
  return { allowHandler: true, signatureValid: false };
}

/**
 * Transfer-approval webhooks: same HMAC when secret is set; non-production allows missing secret with warning.
 */
export function resolveChapaTransferWebhookSecurity(params: {
  rawBody: string;
  headerSig: string | undefined;
  webhookSecret: string;
  nodeEnv: string;
  warn: (msg: string) => void;
}): boolean {
  const { rawBody, headerSig, webhookSecret, nodeEnv, warn } = params;
  if (webhookSecret) {
    return chapaHmacHexMatches(rawBody, webhookSecret, headerSig);
  }
  if (nodeEnv === 'production') {
    return false;
  }
  warn(
    'CHAPA_WEBHOOK_SECRET not set; accepting transfer webhook without signature (non-production only)',
  );
  return true;
}
