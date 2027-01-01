import { Test, TestingModule } from '@nestjs/testing';
import { ThrottlerModule } from '@nestjs/throttler';
import { classifyAuthRequest } from '@/auth/auth-rate-limit.util';
import { BetterAuthRateLimitService } from '@/auth/better-auth-rate-limit.service';

const MOUNT = '/api/v1/auth/better-auth';

describe('BetterAuthRateLimitService', () => {
  let service: BetterAuthRateLimitService;
  let moduleRef: TestingModule;

  const signIn = (ip: string, email: string, url = `${MOUNT}/sign-in/email`) =>
    service.isRateLimited({ ip, url, headers: {}, body: { email } });
  const getSession = (ip: string, cookie: string) =>
    service.isRateLimited({
      ip,
      url: `${MOUNT}/get-session`,
      headers: { cookie: `topdsims.session_token=${cookie}` },
    });

  beforeEach(async () => {
    moduleRef = await Test.createTestingModule({
      imports: [
        ThrottlerModule.forRoot([{ name: 'short', ttl: 60_000, limit: 100 }]),
      ],
      providers: [BetterAuthRateLimitService],
    }).compile();

    service = moduleRef.get(BetterAuthRateLimitService);
  });

  afterEach(async () => {
    await moduleRef.close();
  });

  it('allows 10 attempts per account then limits, whatever the endpoint or letter case', async () => {
    for (let i = 0; i < 10; i++) {
      await expect(signIn('10.0.0.1', 'a@x.test')).resolves.toBe(false);
    }
    await expect(signIn('10.0.0.1', 'A@x.test')).resolves.toBe(true);
    await expect(
      signIn('10.0.0.1', 'a@x.test', '/api/v1/auth/login'),
    ).resolves.toBe(true);
  });

  it('does not lock out other accounts or other IPs', async () => {
    for (let i = 0; i < 11; i++) await signIn('10.0.0.1', 'a@x.test');
    await expect(signIn('10.0.0.1', 'b@x.test')).resolves.toBe(false);
    await expect(signIn('10.0.0.2', 'a@x.test')).resolves.toBe(false);
  });

  it('caps password spraying across accounts from one IP', async () => {
    for (let i = 0; i < 60; i++) {
      await expect(signIn('10.0.0.3', `u${i}@x.test`)).resolves.toBe(false);
    }
    await expect(signIn('10.0.0.3', 'u61@x.test')).resolves.toBe(true);
  });

  it('counts session reads per session, separately from sign-in attempts', async () => {
    for (let i = 0; i < 300; i++) await getSession('10.0.0.4', 'busy');
    await expect(getSession('10.0.0.4', 'busy')).resolves.toBe(true);
    await expect(getSession('10.0.0.4', 'other')).resolves.toBe(false);
    await expect(signIn('10.0.0.4', 'a@x.test')).resolves.toBe(false);
  });

  it('treats unknown auth endpoints as credential attempts', () => {
    expect(classifyAuthRequest(`${MOUNT}/get-session?x=1`)).toBe('session');
    expect(classifyAuthRequest('/api/v1/auth/session')).toBe('session');
    expect(classifyAuthRequest(`${MOUNT}/request-password-reset`)).toBe(
      'credential',
    );
    expect(classifyAuthRequest(`${MOUNT}/sign-in/get-session`)).toBe(
      'credential',
    );
  });
});
