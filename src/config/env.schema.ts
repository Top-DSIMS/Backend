import { z } from 'zod';

const boolFromString = z
  .string()
  .trim()
  .toLowerCase()
  .transform((v) => v === '1' || v === 'true' || v === 'yes');

const optionalBool = z
  .union([z.string(), z.undefined()])
  .transform((v) => (v ? boolFromString.parse(v) : false));

const toInt = (fallback: number, min = 0) =>
  z.union([z.string(), z.undefined()]).transform((v) => {
    if (!v) return fallback;
    const n = parseInt(v, 10);
    return Number.isFinite(n) && n >= min ? n : fallback;
  });

const toFloat01 = (fallback = 0) =>
  z.union([z.string(), z.undefined()]).transform((v) => {
    if (!v) return fallback;
    const n = parseFloat(v);
    return Number.isFinite(n) && n >= 0 && n <= 1 ? n : fallback;
  });

/** Default service / package identifier when `APP_NAME` is unset. */
export const DEFAULT_APP_NAME = 'top-ds-ims';

export const envSchema = z.object({
  NODE_ENV: z
    .enum(['development', 'staging', 'production'])
    .default('development'),
  PORT: toInt(3000, 1),
  /** Logical backend name (health JSON, logs, OTEL default service name, Loki `app` label default). */
  APP_NAME: z.string().optional(),
  DATABASE_URL: z.string().trim().min(1, 'DATABASE_URL is required'),
  BETTER_AUTH_SECRET: z
    .string()
    .trim()
    .min(1, 'BETTER_AUTH_SECRET is required'),
  BETTER_AUTH_URL: z.string().trim().min(1, 'BETTER_AUTH_URL is required'),

  LOG_LEVEL: z.string().optional(),
  LOG_DIR: z.string().optional(),
  LOKI_HOST: z.string().optional(),
  LOKI_LABELS: z.string().optional(),

  CORS_ORIGINS: z.string().optional(),
  SWAGGER_ENABLED: z.string().optional(),
  PERMISSION_GUARD_STRICT: z.string().optional(),

  TRUST_PROXY: z.string().optional(),
  GLOBAL_RATE_LIMIT_PER_IP: z.string().optional(),
  API_RATE_LIMIT_PER_USER: z.string().optional(),
  API_RATE_LIMIT_ANONYMOUS: z.string().optional(),
  SESSION_RATE_LIMIT_PER_MINUTE: z.string().optional(),
  AUTH_RATE_LIMIT_PER_ACCOUNT: z.string().optional(),
  AUTH_RATE_LIMIT_PER_IP: z.string().optional(),
  MAILER_PROVIDER: z
    .string()
    .trim()
    .toLowerCase()
    .pipe(z.enum(['brevo', 'sendgrid', 'ses']))
    .default('brevo'),

  SENTRY_DSN: z.string().optional(),
  SENTRY_ENVIRONMENT: z.string().optional(),
  SENTRY_TRACES_SAMPLE_RATE: z.string().optional(),

  DB_POOL_MAX: z.string().optional(),
  DB_POOL_IDLE_TIMEOUT_MS: z.string().optional(),
  DB_POOL_CONNECTION_TIMEOUT_MS: z.string().optional(),

  STORAGE_TYPE: z.enum(['local', 's3']).default('local'),
  AWS_ACCESS_KEY_ID: z.string().optional(),
  AWS_SECRET_ACCESS_KEY: z.string().optional(),
  AWS_S3_REGION_NAME: z.string().optional(),
  AWS_REGION: z.string().optional(),
  AWS_STORAGE_BUCKET_NAME: z.string().optional(),
  AWS_S3_BUCKET_NAME: z.string().optional(),
  AWS_S3_CUSTOM_DOMAIN: z.string().optional(),
  LOCAL_UPLOAD_PATH: z.string().optional(),
  MEDIA_URL: z.string().optional(),
  BASE_URL: z.string().optional(),
  LOCAL_UPLOAD_URL_SECRET: z.string().optional(),
  LOCAL_UPLOAD_URL_TTL_SECONDS: z.string().optional(),

  AFRO_SMS_TOKEN: z.string().optional(),
  AFRO_SMS_IDENTIFIER: z.string().optional(),
  AFRO_SMS_SENDER_NAME: z.string().optional(),

  BREVO_SMTP_USERNAME: z.string().optional(),
  BREVO_SMTP_PASSWORD: z.string().optional(),
  BREVO_SMTP_HOST: z.string().optional(),
  BREVO_SMTP_PORT: z.string().optional(),
  BREVO_SMTP_SENDER_EMAIL: z.string().optional(),
  BREVO_SMTP_SENDER_NAME: z.string().optional(),

  MAIL_SENDER_EMAIL: z.string().optional(),
  MAIL_SENDER_NAME: z.string().optional(),
  SENDGRID_API_KEY: z.string().optional(),
  SES_SMTP_HOST: z.string().optional(),
  SES_SMTP_USERNAME: z.string().optional(),
  SES_SMTP_PASSWORD: z.string().optional(),
  PASSWORD_RESET_URL: z.string().optional(),

  FIREBASE_SERVICE_ACCOUNT_JSON: z.string().optional(),

  CHAPA_SECRET_KEY: z.string().optional(),
  CHAPA_WEBHOOK_SECRET: z.string().optional(),
  STRIPE_SECRET_KEY: z.string().optional(),
  STRIPE_WEBHOOK_SECRET: z.string().optional(),
  STRIPE_WEBHOOK_SKIP_VERIFY: z.string().optional(),
  FINANCIAL_PUBLIC_BASE_URL: z.string().optional(),

  OTEL_EXPORTER_OTLP_ENDPOINT: z.string().optional(),
  OTEL_SERVICE_NAME: z.string().optional(),
  SENTRY_RELEASE: z.string().optional(),
});

export type EnvConfig = {
  nodeEnv: 'development' | 'staging' | 'production';
  port: number;
  appName: string;
  databaseUrl: string;
  authSecret: string;
  authBaseUrl: string;
  logLevel: string;
  logDir: string;
  lokiHost: string;
  lokiLabels: string;
  corsOrigins: string[];
  swaggerEnabled: boolean;
  permissionGuardStrict: boolean;
  trustProxy: boolean | number | string;
  globalRateLimitPerIp: number;
  apiRateLimitPerUser: number;
  apiRateLimitAnonymous: number;
  sessionRateLimitPerMinute: number;
  authRateLimitPerAccount: number;
  authRateLimitPerIp: number;
  sentryDsn: string;
  sentryEnvironment: string;
  sentryTracesSampleRate: number;
  dbPoolMax: number;
  dbPoolIdleTimeoutMillis: number;
  dbPoolConnectionTimeoutMillis: number;
  storageType: 'local' | 's3';
  awsAccessKeyId: string;
  awsSecretAccessKey: string;
  awsRegion: string;
  awsBucket: string;
  awsCustomDomain: string;
  localUploadPath: string;
  mediaUrl: string;
  localUploadUrlSecret: string;
  localUploadUrlTtlSeconds: number;
  afroSmsToken: string;
  afroSmsIdentifier: string;
  afroSmsSenderName: string;
  brevoSmtpUsername: string;
  brevoSmtpPassword: string;
  brevoSmtpHost: string;
  brevoSmtpPort: number;
  brevoSmtpSenderEmail: string;
  brevoSmtpSenderName: string;
  mailerProvider: 'brevo' | 'sendgrid' | 'ses';
  mailSenderEmail: string;
  mailSenderName: string;
  sendgridApiKey: string;
  sesSmtpHost: string;
  sesSmtpUsername: string;
  sesSmtpPassword: string;
  passwordResetUrl: string;
  firebaseServiceAccountJson: string;
  chapaSecretKey: string;
  chapaWebhookSecret: string;
  stripeSecretKey: string;
  stripeWebhookSecret: string;
  stripeWebhookSkipVerify: boolean;
  financialPublicBaseUrl: string;
  otelExporterOtlpEndpoint: string;
  otelServiceName: string;
  sentryRelease: string;
};

/** Treats `.env.example` placeholders such as `<your-api-key>` as unset. */
function credential(raw: string | undefined): string {
  const value = raw?.trim() ?? '';
  return /^<.*>$/.test(value) ? '' : value;
}

/**
 * Browsers send `Origin` without a path or trailing slash, so entries are reduced
 * to their origin. Wildcards are refused because credentials are allowed.
 */
function parseCorsOrigins(raw: string | undefined): string[] {
  const entries = (raw ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  return entries.map((entry) => {
    // Hybrid apps use custom schemes (capacitor://localhost); keep those verbatim.
    if (/^[a-z][a-z0-9+.-]*:\/\//i.test(entry) && !/^https?:/i.test(entry)) {
      return entry.replace(/\/$/, '');
    }
    let url: URL;
    try {
      url = new URL(entry);
    } catch {
      throw new Error(
        `CORS_ORIGINS entry "${entry}" is not an absolute URL such as https://app.example.com`,
      );
    }
    return url.origin;
  });
}

/**
 * Fastify `trustProxy`: a hop count (`1`), `true`, or a comma-separated list of
 * proxy addresses/CIDRs. Unset means `X-Forwarded-For` is ignored.
 */
function parseTrustProxy(raw: string | undefined): boolean | number | string {
  const value = raw?.trim() ?? '';
  if (!value || value.toLowerCase() === 'false') return false;
  if (value.toLowerCase() === 'true') return true;
  return /^\d+$/.test(value) ? Number(value) : value;
}

function normalizeEnvInput(input: NodeJS.ProcessEnv): NodeJS.ProcessEnv {
  const normalized: NodeJS.ProcessEnv = { ...input };
  const isTestEnv = (normalized.NODE_ENV ?? '').toLowerCase() === 'test';
  if (isTestEnv) {
    normalized.NODE_ENV = 'development';
    normalized.DATABASE_URL =
      normalized.DATABASE_URL ??
      'postgresql://postgres:postgres@localhost:5432/test?schema=public';
    normalized.BETTER_AUTH_SECRET =
      normalized.BETTER_AUTH_SECRET ?? 'test-secret';
    normalized.BETTER_AUTH_URL =
      normalized.BETTER_AUTH_URL ?? 'http://localhost:3001';
  }
  return normalized;
}

export function parseEnv(input: NodeJS.ProcessEnv): EnvConfig {
  const normalized = normalizeEnvInput(input);

  const parsed = envSchema.parse(normalized);
  const nodeEnv = parsed.NODE_ENV;
  const appName = parsed.APP_NAME?.trim() || DEFAULT_APP_NAME;
  const mediaUrl =
    parsed.MEDIA_URL ?? parsed.BASE_URL ?? 'http://localhost:3000';

  return {
    nodeEnv,
    port: parsed.PORT,
    appName,
    databaseUrl: parsed.DATABASE_URL,
    authSecret: parsed.BETTER_AUTH_SECRET,
    authBaseUrl: parsed.BETTER_AUTH_URL,
    logLevel: (
      parsed.LOG_LEVEL ?? (nodeEnv === 'development' ? 'debug' : 'info')
    ).toLowerCase(),
    logDir: parsed.LOG_DIR ?? './logs',
    lokiHost: parsed.LOKI_HOST?.trim() ?? '',
    lokiLabels: parsed.LOKI_LABELS ?? `app=${appName}`,
    corsOrigins: parseCorsOrigins(parsed.CORS_ORIGINS),
    swaggerEnabled: optionalBool.parse(parsed.SWAGGER_ENABLED),
    permissionGuardStrict:
      optionalBool.parse(parsed.PERMISSION_GUARD_STRICT) ||
      nodeEnv !== 'development',
    trustProxy: parseTrustProxy(parsed.TRUST_PROXY),
    globalRateLimitPerIp: toInt(3_000, 1).parse(
      parsed.GLOBAL_RATE_LIMIT_PER_IP,
    ),
    apiRateLimitPerUser: toInt(300, 1).parse(parsed.API_RATE_LIMIT_PER_USER),
    apiRateLimitAnonymous: toInt(100, 1).parse(parsed.API_RATE_LIMIT_ANONYMOUS),
    sessionRateLimitPerMinute: toInt(300, 1).parse(
      parsed.SESSION_RATE_LIMIT_PER_MINUTE,
    ),
    authRateLimitPerAccount: toInt(10, 1).parse(
      parsed.AUTH_RATE_LIMIT_PER_ACCOUNT,
    ),
    authRateLimitPerIp: toInt(60, 1).parse(parsed.AUTH_RATE_LIMIT_PER_IP),
    sentryDsn: parsed.SENTRY_DSN?.trim() ?? '',
    sentryEnvironment: parsed.SENTRY_ENVIRONMENT?.trim() ?? nodeEnv,
    sentryTracesSampleRate: toFloat01(0).parse(
      parsed.SENTRY_TRACES_SAMPLE_RATE,
    ),
    dbPoolMax: toInt(10, 1).parse(parsed.DB_POOL_MAX),
    dbPoolIdleTimeoutMillis: toInt(30_000, 1).parse(
      parsed.DB_POOL_IDLE_TIMEOUT_MS,
    ),
    dbPoolConnectionTimeoutMillis: toInt(5_000, 1).parse(
      parsed.DB_POOL_CONNECTION_TIMEOUT_MS,
    ),
    storageType: parsed.STORAGE_TYPE,
    awsAccessKeyId: parsed.AWS_ACCESS_KEY_ID ?? '',
    awsSecretAccessKey: parsed.AWS_SECRET_ACCESS_KEY ?? '',
    awsRegion: parsed.AWS_S3_REGION_NAME ?? parsed.AWS_REGION ?? 'us-east-1',
    awsBucket:
      parsed.AWS_STORAGE_BUCKET_NAME ?? parsed.AWS_S3_BUCKET_NAME ?? '',
    awsCustomDomain: parsed.AWS_S3_CUSTOM_DOMAIN ?? '',
    localUploadPath: parsed.LOCAL_UPLOAD_PATH ?? 'uploads',
    mediaUrl,
    localUploadUrlSecret: parsed.LOCAL_UPLOAD_URL_SECRET?.trim() ?? '',
    localUploadUrlTtlSeconds: toInt(604_800, 1).parse(
      parsed.LOCAL_UPLOAD_URL_TTL_SECONDS,
    ),
    afroSmsToken: credential(parsed.AFRO_SMS_TOKEN),
    afroSmsIdentifier: credential(parsed.AFRO_SMS_IDENTIFIER),
    afroSmsSenderName: parsed.AFRO_SMS_SENDER_NAME?.trim() ?? 'TOP-DS-IMS',
    brevoSmtpUsername: credential(parsed.BREVO_SMTP_USERNAME),
    brevoSmtpPassword: credential(parsed.BREVO_SMTP_PASSWORD),
    brevoSmtpHost: parsed.BREVO_SMTP_HOST?.trim() ?? 'smtp-relay.brevo.com',
    brevoSmtpPort: toInt(587, 1).parse(parsed.BREVO_SMTP_PORT),
    brevoSmtpSenderEmail: parsed.BREVO_SMTP_SENDER_EMAIL?.trim() ?? '',
    brevoSmtpSenderName: parsed.BREVO_SMTP_SENDER_NAME?.trim() ?? 'TOP-DS-IMS',
    mailerProvider: parsed.MAILER_PROVIDER,
    mailSenderEmail:
      credential(parsed.MAIL_SENDER_EMAIL) ||
      credential(parsed.BREVO_SMTP_SENDER_EMAIL),
    mailSenderName:
      parsed.MAIL_SENDER_NAME?.trim() ||
      parsed.BREVO_SMTP_SENDER_NAME?.trim() ||
      'TOP-DS-IMS',
    sendgridApiKey: credential(parsed.SENDGRID_API_KEY),
    sesSmtpHost: credential(parsed.SES_SMTP_HOST),
    sesSmtpUsername: credential(parsed.SES_SMTP_USERNAME),
    sesSmtpPassword: credential(parsed.SES_SMTP_PASSWORD),
    passwordResetUrl: parsed.PASSWORD_RESET_URL?.trim() ?? '',
    firebaseServiceAccountJson: credential(
      parsed.FIREBASE_SERVICE_ACCOUNT_JSON,
    ),
    chapaSecretKey: parsed.CHAPA_SECRET_KEY?.trim() ?? '',
    chapaWebhookSecret: parsed.CHAPA_WEBHOOK_SECRET?.trim() ?? '',
    stripeSecretKey: parsed.STRIPE_SECRET_KEY?.trim() ?? '',
    stripeWebhookSecret: parsed.STRIPE_WEBHOOK_SECRET?.trim() ?? '',
    stripeWebhookSkipVerify: optionalBool.parse(
      parsed.STRIPE_WEBHOOK_SKIP_VERIFY,
    ),
    financialPublicBaseUrl:
      parsed.FINANCIAL_PUBLIC_BASE_URL?.trim() ?? mediaUrl.replace(/\/$/, ''),
    otelExporterOtlpEndpoint: parsed.OTEL_EXPORTER_OTLP_ENDPOINT?.trim() ?? '',
    otelServiceName: parsed.OTEL_SERVICE_NAME?.trim() ?? appName,
    sentryRelease: parsed.SENTRY_RELEASE?.trim() ?? '',
  };
}

export function validateEnv(input: NodeJS.ProcessEnv): void {
  parseEnv(input);
}
