import { Test, TestingModule } from '@nestjs/testing';
import { ThrottlerModule } from '@nestjs/throttler';
import { BetterAuthRateLimitService } from '@/auth/better-auth-rate-limit.service';

describe('BetterAuthRateLimitService', () => {
  let service: BetterAuthRateLimitService;
  let moduleRef: TestingModule;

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

  it('allows up to 10 hits per IP then rate-limits', async () => {
    const ip = '10.0.0.1';
    for (let i = 0; i < 10; i++) {
      await expect(service.isRateLimited(ip)).resolves.toBe(false);
    }
    await expect(service.isRateLimited(ip)).resolves.toBe(true);
  });

  it('tracks different IPs independently', async () => {
    for (let i = 0; i < 10; i++) {
      await expect(service.isRateLimited('10.0.0.2')).resolves.toBe(false);
    }
    await expect(service.isRateLimited('10.0.0.3')).resolves.toBe(false);
  });
});
