import { Env } from '@/utils/env';

describe('Env', () => {
  const envSnapshot = { ...process.env };
  const touched = new Set<string>();

  function setEnv(key: string, value: string | undefined): void {
    touched.add(key);
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
    Env.__resetForTests();
  }

  afterEach(() => {
    for (const key of touched) {
      const v = envSnapshot[key];
      if (v === undefined) delete process.env[key];
      else process.env[key] = v;
    }
    touched.clear();
    Env.__resetForTests();
  });

  describe('validateRequired', () => {
    it('throws when DATABASE_URL missing', () => {
      setEnv('NODE_ENV', 'development');
      setEnv('DATABASE_URL', undefined);
      setEnv('BETTER_AUTH_SECRET', 'x');
      setEnv('BETTER_AUTH_URL', 'http://localhost');
      expect(() => Env.validateRequired()).toThrow(/DATABASE_URL/);
    });

    it('does not throw when required vars set', () => {
      setEnv('DATABASE_URL', 'postgresql://localhost/db');
      setEnv('BETTER_AUTH_SECRET', 'secret-secret-secret');
      setEnv('BETTER_AUTH_URL', 'http://localhost:5000');
      expect(() => Env.validateRequired()).not.toThrow();
    });
  });

  describe('corsOrigins', () => {
    it('returns empty array when CORS_ORIGINS unset', () => {
      setEnv('CORS_ORIGINS', undefined);
      expect(Env.corsOrigins).toEqual([]);
    });

    it('parses comma-separated CORS_ORIGINS', () => {
      setEnv('CORS_ORIGINS', 'https://a.com, https://b.com');
      expect(Env.corsOrigins).toEqual(['https://a.com', 'https://b.com']);
    });
  });

  describe('deployment hardening', () => {
    it('reduces CORS entries to origins and keeps hybrid-app schemes', () => {
      setEnv(
        'CORS_ORIGINS',
        'https://a.com/, https://b.com/x, capacitor://localhost',
      );
      expect(Env.corsOrigins).toEqual([
        'https://a.com',
        'https://b.com',
        'capacitor://localhost',
      ]);
    });

    it('rejects a CORS wildcard because credentials are allowed', () => {
      setEnv('CORS_ORIGINS', '*');
      expect(() => Env.corsOrigins).toThrow(/CORS_ORIGINS/);
    });

    it.each([
      [undefined, false],
      ['true', true],
      ['1', 1],
      ['10.0.0.0/8', '10.0.0.0/8'],
    ])('parses TRUST_PROXY=%s', (raw, expected) => {
      setEnv('TRUST_PROXY', raw);
      expect(Env.trustProxy).toBe(expected);
    });

    it('treats .env.example placeholders as unset credentials', () => {
      setEnv('BREVO_SMTP_PASSWORD', '<your-brevo-smtp-password>');
      expect(Env.brevoSmtpPassword).toBe('');
    });
  });

  describe('swaggerEnabled', () => {
    it('is false by default', () => {
      setEnv('SWAGGER_ENABLED', undefined);
      expect(Env.swaggerEnabled).toBe(false);
    });

    it('is true when SWAGGER_ENABLED=true', () => {
      setEnv('SWAGGER_ENABLED', 'true');
      expect(Env.swaggerEnabled).toBe(true);
    });
  });

  describe('localUploadUrlSecret', () => {
    it('is empty when unset', () => {
      setEnv('LOCAL_UPLOAD_URL_SECRET', undefined);
      expect(Env.localUploadUrlSecret).toBe('');
    });

    it('returns trimmed value when set', () => {
      setEnv('LOCAL_UPLOAD_URL_SECRET', '  abc  ');
      expect(Env.localUploadUrlSecret).toBe('abc');
    });
  });

  describe('localUploadUrlTtlSeconds', () => {
    it('defaults to 7 days when unset', () => {
      setEnv('LOCAL_UPLOAD_URL_TTL_SECONDS', undefined);
      expect(Env.localUploadUrlTtlSeconds).toBe(604_800);
    });

    it('parses positive integer override', () => {
      setEnv('LOCAL_UPLOAD_URL_TTL_SECONDS', '3600');
      expect(Env.localUploadUrlTtlSeconds).toBe(3600);
    });
  });

  describe('appName', () => {
    it('defaults to top-ds-ims when APP_NAME unset', () => {
      setEnv('APP_NAME', undefined);
      expect(Env.appName).toBe('top-ds-ims');
    });

    it('uses trimmed APP_NAME when set', () => {
      setEnv('APP_NAME', '  my-api  ');
      expect(Env.appName).toBe('my-api');
    });
  });

  describe('port', () => {
    it('defaults to 3000 when PORT unset', () => {
      setEnv('PORT', undefined);
      expect(Env.port).toBe(3000);
    });

    it('parses PORT when set', () => {
      setEnv('PORT', '8080');
      expect(Env.port).toBe(8080);
    });
  });

  describe('sentryRelease', () => {
    it('is empty when SENTRY_RELEASE unset', () => {
      setEnv('SENTRY_RELEASE', undefined);
      expect(Env.sentryRelease).toBe('');
    });

    it('returns trimmed SENTRY_RELEASE', () => {
      setEnv('SENTRY_RELEASE', '  kitab@1.2.3+abc  ');
      expect(Env.sentryRelease).toBe('kitab@1.2.3+abc');
    });
  });
});
