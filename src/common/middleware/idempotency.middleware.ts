import { createHash } from 'crypto';
import { FastifyReply, FastifyRequest } from 'fastify';
import Redis from 'ioredis';

/** Claimed keys with their expiry time, for instances without Redis. */
const memoryStore = new Map<string, number>();
const MAX_MEMORY_KEYS = 10_000;
const claimedKeys = new WeakMap<FastifyRequest, string>();
let redisClient: Redis | null = null;

function getRedis(): Redis | null {
  if (redisClient) return redisClient;
  const host = process.env.REDIS_HOST?.trim();
  if (!host) return null;
  redisClient = new Redis({
    host,
    port: Number(process.env.REDIS_PORT ?? 6379),
    password: process.env.REDIS_PASSWORD?.trim() || undefined,
    lazyConnect: true,
  });
  // Without a listener ioredis rethrows connection errors and ends the process.
  redisClient.on('error', () => undefined);
  return redisClient;
}

async function readyRedis(): Promise<Redis | null> {
  const redis = getRedis();
  if (!redis) return null;
  if (redis.status !== 'ready') {
    await redis.connect().catch(() => undefined);
  }
  return redis.status === 'ready' ? redis : null;
}

/** Callers must not collide on, or learn about, each other's keys. */
function callerScope(req: FastifyRequest): string {
  const identity =
    req.headers.authorization || req.headers.cookie || `ip:${req.ip}`;
  return createHash('sha256').update(identity).digest('hex').slice(0, 32);
}

function claimInMemory(key: string, now: number, ttlMs: number): boolean {
  const expiresAt = memoryStore.get(key);
  if (expiresAt !== undefined && expiresAt > now) return false;
  if (memoryStore.size >= MAX_MEMORY_KEYS) {
    for (const [stored, expiry] of memoryStore) {
      if (expiry <= now) memoryStore.delete(stored);
    }
  }
  memoryStore.set(key, now + ttlMs);
  return true;
}

export async function enforceIdempotency(
  req: FastifyRequest,
  reply: FastifyReply,
): Promise<boolean> {
  const method = req.method.toUpperCase();
  if (!['POST', 'PUT', 'PATCH'].includes(method)) return true;

  const url = req.url ?? '';
  const isProtected =
    url.startsWith('/api/v1/financial') ||
    url.includes('/webhook') ||
    /^\/api\/v1\/enrollments\/[^/]+\/payments(\?|$)/.test(url);
  if (!isProtected) return true;

  const header = req.headers['idempotency-key'];
  const idempotencyKey = Array.isArray(header) ? header[0] : header;
  if (!idempotencyKey) return true;

  const cacheKey = `idempotency:${callerScope(req)}:${method}:${url}:${idempotencyKey}`;
  const ttlSeconds = Number(process.env.IDEMPOTENCY_TTL_SECONDS ?? 86_400);
  const now = Date.now();

  const redis = await readyRedis();
  const claimed = redis
    ? (await redis.set(cacheKey, String(now), 'EX', ttlSeconds, 'NX')) !== null
    : claimInMemory(cacheKey, now, ttlSeconds * 1000);

  if (!claimed) {
    void reply.status(409).send({
      success: false,
      statusCode: 409,
      message: 'Duplicate idempotency request',
      error: 'Conflict',
    });
    return false;
  }
  claimedKeys.set(req, cacheKey);
  return true;
}

/**
 * Frees the key when the request failed, so the client can correct it and retry
 * with the same key. Call once the response status is known.
 */
export async function releaseIdempotencyOnFailure(
  req: FastifyRequest,
  statusCode: number,
): Promise<void> {
  const cacheKey = claimedKeys.get(req);
  if (!cacheKey || statusCode < 400) return;
  claimedKeys.delete(req);
  memoryStore.delete(cacheKey);
  const redis = await readyRedis();
  await redis?.del(cacheKey).catch(() => undefined);
}
