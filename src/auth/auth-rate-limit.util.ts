import { createHash } from 'crypto';

export type AuthRequestKind = 'credential' | 'session';

/**
 * Auth endpoints that only act on an existing session. They are polled by every
 * open dashboard tab, so they get the generous session budget. Anything not
 * listed is treated as a credential attempt (fail closed).
 */
const SESSION_ENDPOINTS = new Set([
  // Better Auth mount
  'get-session',
  'list-sessions',
  'sign-out',
  'token',
  'jwks',
  'ok',
  'error',
  // Nest AuthController
  'session',
  'logout',
  'refresh',
]);

export function classifyAuthRequest(url: string): AuthRequestKind {
  const path = url.split('?')[0].replace(/\/+$/, '');
  const match = /\/auth\/(?:better-auth\/)?(.+)$/.exec(path);
  return match && SESSION_ENDPOINTS.has(match[1]) ? 'session' : 'credential';
}

function digest(value: string): string {
  return createHash('sha256').update(value).digest('hex').slice(0, 32);
}

type HeaderBag = Record<string, string | string[] | undefined>;

function first(value: string | string[] | undefined): string {
  return (Array.isArray(value) ? value[0] : value) ?? '';
}

/**
 * Stable, non-reversible key for the session a request presents (bearer token or
 * Better Auth session cookie). Null when the request carries neither.
 */
export function sessionKeyFromHeaders(headers: HeaderBag): string | null {
  const bearer = /^Bearer\s+(\S+)/i.exec(first(headers.authorization));
  if (bearer) return digest(bearer[1]);
  const cookie = /(?:^|;\s*)[^=;\s]*\.session_token=([^;]+)/.exec(
    first(headers.cookie),
  );
  return cookie ? digest(cookie[1]) : null;
}

/** Key for the account (or one-time token) a credential request targets. */
export function accountKeyFromBody(body: unknown): string | null {
  if (!body || typeof body !== 'object') return null;
  const { email, token, refreshToken } = body as Record<string, unknown>;
  if (typeof email === 'string' && email.trim()) {
    return digest(email.trim().toLowerCase());
  }
  const secret = [token, refreshToken].find(
    (v): v is string => typeof v === 'string' && v.length > 0,
  );
  return secret ? digest(secret) : null;
}
