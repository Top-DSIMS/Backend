import { FastifyReply, FastifyRequest } from 'fastify';
import Redis from 'ioredis';

const memoryStore = new Map<string, number>();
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
  return redisClient;
}

export async function enforceIdempotency(
  req: FastifyRequest,
  reply: FastifyReply,
): Promise<boolean> {
  const method = req.method.toUpperCase();
  if (!['POST', 'PUT', 'PATCH'].includes(method)) return true;

  const url = req.url ?? '';
  const isProtected =
    url.startsWith('/api/v1/financial') || url.includes('/webhook');
  if (!isProtected) return true;

  const key = req.headers['idempotency-key'];
  const idempotencyKey = Array.isArray(key) ? key[0] : key;
  if (!idempotencyKey) return true;

  const cacheKey = `idempotency:${method}:${url}:${idempotencyKey}`;
  const ttlSeconds = Number(process.env.IDEMPOTENCY_TTL_SECONDS ?? 86_400);
  const now = Date.now();
  const redis = getRedis();

  if (redis) {
    try {
      await redis.connect();
    } catch {
      // no-op; falls back to memory
    }
    if (redis.status === 'ready') {
      const inserted = await redis.set(
        cacheKey,
        String(now),
        'EX',
        ttlSeconds,
        'NX',
      );
      if (inserted === null) {
        void reply.status(409).send({
          success: false,
          statusCode: 409,
          message: 'Duplicate idempotency request',
          error: 'Conflict',
        });
        return false;
      }
      return true;
    }
  }

  const existing = memoryStore.get(cacheKey);
  if (existing && now - existing < ttlSeconds * 1000) {
    void reply.status(409).send({
      success: false,
      statusCode: 409,
      message: 'Duplicate idempotency request',
      error: 'Conflict',
    });
    return false;
  }
  memoryStore.set(cacheKey, now);
  return true;
}
