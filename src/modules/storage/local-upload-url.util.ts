import { createHmac, timingSafeEqual } from 'crypto';

const EXP_PARAM = 'exp';
const SIG_PARAM = 'sig';

function computeSig(secret: string, pathname: string, exp: number): string {
  return createHmac('sha256', secret)
    .update(`${pathname}\n${exp}`)
    .digest('base64url');
}

/**
 * Appends time-limited HMAC query parameters to a public URL whose path is under `/uploads/`.
 * When `LOCAL_UPLOAD_URL_SECRET` is set, `main.ts` rejects unsigned GET/HEAD to `/uploads/*`.
 */
export function signLocalUploadPublicUrl(
  publicUrl: string,
  secret: string,
  ttlSeconds: number,
): string {
  const u = new URL(publicUrl);
  if (!u.pathname.startsWith('/uploads/')) return publicUrl;
  const exp = Math.floor(Date.now() / 1000) + ttlSeconds;
  const sig = computeSig(secret, u.pathname, exp);
  u.searchParams.set(EXP_PARAM, String(exp));
  u.searchParams.set(SIG_PARAM, sig);
  return u.toString();
}

/**
 * Verifies `exp` / `sig` query params for a GET/HEAD to local upload files.
 */
export function verifyLocalUploadSignature(
  pathname: string,
  secret: string,
  expStr: string | undefined,
  sigStr: string | undefined,
): boolean {
  if (!pathname.startsWith('/uploads/')) return true;
  if (!expStr?.trim() || !sigStr?.trim()) return false;
  const exp = parseInt(expStr, 10);
  if (!Number.isFinite(exp)) return false;
  if (exp < Math.floor(Date.now() / 1000)) return false;
  const expected = computeSig(secret, pathname, exp);
  const sig = sigStr.trim();
  if (expected.length !== sig.length) return false;
  try {
    return timingSafeEqual(Buffer.from(expected), Buffer.from(sig));
  } catch {
    return false;
  }
}

export function localUploadRequestAllowed(
  method: string,
  rawUrl: string,
  secret: string,
): boolean {
  const q = rawUrl.indexOf('?');
  const pathname = q >= 0 ? rawUrl.slice(0, q) : rawUrl;
  if (!pathname.startsWith('/uploads/')) return true;
  const m = method.toUpperCase();
  if (m !== 'GET' && m !== 'HEAD') return true;
  const qs = q >= 0 ? rawUrl.slice(q + 1) : '';
  const params = new URLSearchParams(qs);
  return verifyLocalUploadSignature(
    pathname,
    secret,
    params.get(EXP_PARAM) ?? undefined,
    params.get(SIG_PARAM) ?? undefined,
  );
}
