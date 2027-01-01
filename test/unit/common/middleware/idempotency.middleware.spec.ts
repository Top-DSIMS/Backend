import type { FastifyReply, FastifyRequest } from 'fastify';
import {
  enforceIdempotency,
  releaseIdempotencyOnFailure,
} from '@/common/middleware/idempotency.middleware';

describe('idempotency', () => {
  const request = (
    key: string,
    user: string,
    url = '/api/v1/financial/refunds',
  ) =>
    ({
      method: 'POST',
      url,
      ip: '10.0.0.1',
      headers: { 'idempotency-key': key, authorization: `Bearer ${user}` },
    }) as unknown as FastifyRequest;
  const reply = () => {
    const r = { status: jest.fn(), send: jest.fn() };
    r.status.mockReturnValue(r);
    return r;
  };
  const enforce = (req: FastifyRequest, r = reply()) =>
    enforceIdempotency(req, r as unknown as FastifyReply);
  const redisHost = process.env.REDIS_HOST;

  beforeAll(() => {
    delete process.env.REDIS_HOST;
  });
  afterAll(() => {
    if (redisHost !== undefined) process.env.REDIS_HOST = redisHost;
  });

  it('refuses a repeated key with 409', async () => {
    const r = reply();
    expect(await enforce(request('a', 'u1'))).toBe(true);
    expect(await enforce(request('a', 'u1'), r)).toBe(false);
    expect(r.status).toHaveBeenCalledWith(409);
  });

  it('keeps the keys of different callers apart', async () => {
    expect(await enforce(request('b', 'u1'))).toBe(true);
    expect(await enforce(request('b', 'u2'))).toBe(true);
  });

  it('frees the key after a failure but not after a success', async () => {
    const failed = request('c', 'u1');
    await enforce(failed);
    await releaseIdempotencyOnFailure(failed, 400);
    const succeeded = request('c', 'u1');
    expect(await enforce(succeeded)).toBe(true);
    await releaseIdempotencyOnFailure(succeeded, 201);
    expect(await enforce(request('c', 'u1'))).toBe(false);
  });

  it('a refused duplicate does not free the original key', async () => {
    await enforce(request('d', 'u1'));
    const duplicate = request('d', 'u1');
    await enforce(duplicate);
    await releaseIdempotencyOnFailure(duplicate, 409);
    expect(await enforce(request('d', 'u1'))).toBe(false);
  });
});
