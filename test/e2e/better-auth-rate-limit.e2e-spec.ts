import { Test, TestingModule } from '@nestjs/testing';
import { ThrottlerModule } from '@nestjs/throttler';
import { BetterAuthRateLimitService } from '../../src/auth/better-auth-rate-limit.service';

describe('BetterAuth rate limit (e2e-style integration)', () => {
  it('returns true on the 11th request for the same IP and account', async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [
        ThrottlerModule.forRoot([{ name: 'short', ttl: 60_000, limit: 100 }]),
      ],
      providers: [BetterAuthRateLimitService],
    }).compile();

    const service = moduleFixture.get(BetterAuthRateLimitService);
    const attempt = {
      ip: '203.0.113.9',
      url: '/api/v1/auth/better-auth/sign-in/email',
      headers: {},
      body: { email: 'user@example.test' },
    };
    for (let i = 0; i < 10; i++) {
      await expect(service.isRateLimited(attempt)).resolves.toBe(false);
    }
    await expect(service.isRateLimited(attempt)).resolves.toBe(true);
    await moduleFixture.close();
  }, 30_000);
});
