import { HealthService } from '@/health/health.service';
import { PrismaService } from '@/prisma/prisma.service';

describe('HealthService', () => {
  let service: HealthService;
  let prisma: { client: { $queryRaw: jest.Mock } };

  beforeEach(() => {
    prisma = {
      client: {
        $queryRaw: jest.fn().mockResolvedValue(1),
      },
    };
    service = new HealthService(prisma as unknown as PrismaService);
  });

  it('reports database ok when query succeeds', async () => {
    const h = await service.getHealth();
    expect(h.checks.database.status).toBe('ok');
    // Overall may be degraded if optional integrations are unset in process.env
  }, 15000);

  it('returns down when database fails', async () => {
    prisma.client.$queryRaw.mockRejectedValueOnce(new Error('db down'));
    const h = await service.getHealth();
    expect(h.status).toBe('down');
    expect(h.checks.database.status).toBe('down');
  }, 15000);

  it('aggregates degraded when optional deps missing', async () => {
    const keys = [
      'BREVO_SMTP_USERNAME',
      'BREVO_SMTP_PASSWORD',
      'AFRO_SMS_TOKEN',
      'FIREBASE_SERVICE_ACCOUNT_JSON',
    ] as const;
    const saved: Record<string, string | undefined> = {};
    try {
      for (const k of keys) {
        saved[k] = process.env[k];
        delete process.env[k];
      }

      const h = await service.getHealth();
      expect(h.checks.smtp.status).toBe('degraded');
      expect(h.checks.sms.status).toBe('degraded');
      expect(h.checks.fcm.status).toBe('degraded');
      expect(h.status).toBe('degraded');
    } finally {
      for (const k of keys) {
        if (saved[k] !== undefined) process.env[k] = saved[k];
        else delete process.env[k];
      }
    }
  });
});
