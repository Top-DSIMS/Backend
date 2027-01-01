import { parseEnv, validateEnv } from '../config/env.schema';

export type NodeEnv = 'development' | 'staging' | 'production';
let cachedConfig: ReturnType<typeof parseEnv> | null = null;

function getConfig(): ReturnType<typeof parseEnv> {
  if (!cachedConfig) {
    cachedConfig = parseEnv(process.env);
  }
  return cachedConfig;
}

export class Env {
  static get port(): number {
    return getConfig().port;
  }

  /**
   * Logical backend name (`APP_NAME`), used in health payloads, log `service`, and as the
   * default OpenTelemetry service name when `OTEL_SERVICE_NAME` is unset.
   */
  static get appName(): string {
    return getConfig().appName;
  }

  /** Firebase Admin SDK app name (must match `initializeApp` / health FCM probe). */
  static get firebaseAdminAppName(): string {
    return `${getConfig().appName}-fcm`;
  }

  static get databaseUrl(): string {
    return getConfig().databaseUrl;
  }

  static get nodeEnv(): NodeEnv {
    return getConfig().nodeEnv;
  }

  static get logLevel(): string {
    return getConfig().logLevel;
  }

  static get logDir(): string {
    return getConfig().logDir;
  }

  static get lokiHost(): string {
    return getConfig().lokiHost;
  }

  static get lokiLabels(): string {
    return getConfig().lokiLabels;
  }

  static get authSecret(): string {
    return getConfig().authSecret;
  }

  static get authBaseUrl(): string {
    return getConfig().authBaseUrl;
  }

  /**
   * Allowed CORS origins for production/staging — comma-separated in `CORS_ORIGINS`.
   * Empty means no browser origins are allowed (reflect in deployment docs).
   * In development, `main.ts` uses `origin: true` instead of this list.
   */
  static get corsOrigins(): string[] {
    return getConfig().corsOrigins;
  }

  /** When true, Swagger UI is mounted even in production (default: off in production). */
  static get swaggerEnabled(): boolean {
    return getConfig().swaggerEnabled;
  }

  /**
   * When true, `PermissionGuard` denies requests if `@RequirePermission` metadata is missing
   * on the handler or class (fail-closed). Default false for backward compatibility; enable in staging/CI.
   */
  static get permissionGuardStrict(): boolean {
    return getConfig().permissionGuardStrict;
  }

  /** Fastify `trustProxy`; needed behind a load balancer so `req.ip` is the client. */
  static get trustProxy(): boolean | number | string {
    return getConfig().trustProxy;
  }

  /** Requests per minute per client IP, before authentication (flood ceiling). */
  static get globalRateLimitPerIp(): number {
    return getConfig().globalRateLimitPerIp;
  }

  /** Authenticated API requests per minute per user. */
  static get apiRateLimitPerUser(): number {
    return getConfig().apiRateLimitPerUser;
  }

  /** Anonymous API requests per minute per IP. */
  static get apiRateLimitAnonymous(): number {
    return getConfig().apiRateLimitAnonymous;
  }

  /** Session reads / sign-outs per minute per session. */
  static get sessionRateLimitPerMinute(): number {
    return getConfig().sessionRateLimitPerMinute;
  }

  /** Credential attempts per minute per IP and target account. */
  static get authRateLimitPerAccount(): number {
    return getConfig().authRateLimitPerAccount;
  }

  /** Credential attempts per minute per IP across all accounts. */
  static get authRateLimitPerIp(): number {
    return getConfig().authRateLimitPerIp;
  }

  /** Sentry DSN; when empty, Sentry is not initialized. */
  static get sentryDsn(): string {
    return getConfig().sentryDsn;
  }

  static get sentryEnvironment(): string {
    return getConfig().sentryEnvironment;
  }

  static get sentryTracesSampleRate(): number {
    return getConfig().sentryTracesSampleRate;
  }

  /** Max connections in the pg pool used by Prisma adapter (default 10). */
  static get dbPoolMax(): number {
    return getConfig().dbPoolMax;
  }

  static get dbPoolIdleTimeoutMillis(): number {
    return getConfig().dbPoolIdleTimeoutMillis;
  }

  static get dbPoolConnectionTimeoutMillis(): number {
    return getConfig().dbPoolConnectionTimeoutMillis;
  }

  // ── Storage ────────────────────────────────────────────────────────────────

  static get storageType(): 's3' | 'local' {
    return getConfig().storageType;
  }

  static get awsAccessKeyId(): string {
    return getConfig().awsAccessKeyId;
  }

  static get awsSecretAccessKey(): string {
    return getConfig().awsSecretAccessKey;
  }

  static get awsRegion(): string {
    return getConfig().awsRegion;
  }

  static get awsBucket(): string {
    return getConfig().awsBucket;
  }

  static get awsCustomDomain(): string {
    return getConfig().awsCustomDomain;
  }

  static get localUploadPath(): string {
    return getConfig().localUploadPath;
  }

  static get mediaUrl(): string {
    return getConfig().mediaUrl;
  }

  /**
   * When set, local `/uploads/*` responses from the API include signed query params and
   * the server rejects unsigned GET/HEAD to `/uploads/*` (enforced in bootstrap).
   */
  static get localUploadUrlSecret(): string {
    return getConfig().localUploadUrlSecret;
  }

  /** TTL for signed local upload URLs (default 7 days). */
  static get localUploadUrlTtlSeconds(): number {
    return getConfig().localUploadUrlTtlSeconds;
  }

  // ── AfroSMS (optional: omit to disable SMS; health check reports degraded) ───

  static get afroSmsToken(): string {
    return getConfig().afroSmsToken;
  }

  static get afroSmsIdentifier(): string {
    return getConfig().afroSmsIdentifier;
  }

  static get afroSmsSenderName(): string {
    return getConfig().afroSmsSenderName;
  }

  // ── Brevo SMTP (optional: omit to disable email; health check reports degraded) ─

  static get brevoSmtpUsername(): string {
    return getConfig().brevoSmtpUsername;
  }

  static get brevoSmtpPassword(): string {
    return getConfig().brevoSmtpPassword;
  }

  static get brevoSmtpHost(): string {
    return getConfig().brevoSmtpHost;
  }

  static get brevoSmtpPort(): number {
    return getConfig().brevoSmtpPort;
  }

  static get brevoSmtpSenderEmail(): string {
    return getConfig().brevoSmtpSenderEmail;
  }

  static get brevoSmtpSenderName(): string {
    return getConfig().brevoSmtpSenderName;
  }

  /** Mail transport selected by `MAILER_PROVIDER` (default `brevo`). */
  static get mailerProvider(): 'brevo' | 'sendgrid' | 'ses' {
    return getConfig().mailerProvider;
  }

  static get mailSenderEmail(): string {
    return getConfig().mailSenderEmail;
  }

  static get mailSenderName(): string {
    return getConfig().mailSenderName;
  }

  static get sendgridApiKey(): string {
    return getConfig().sendgridApiKey;
  }

  static get sesSmtpHost(): string {
    return getConfig().sesSmtpHost;
  }

  static get sesSmtpUsername(): string {
    return getConfig().sesSmtpUsername;
  }

  static get sesSmtpPassword(): string {
    return getConfig().sesSmtpPassword;
  }

  /** Portal page that receives `?token=` from password reset emails. */
  static get passwordResetUrl(): string {
    return getConfig().passwordResetUrl;
  }

  // ── Firebase (FCM) ─────────────────────────────────────────────────────────

  /** Raw JSON string (or base64-encoded JSON) of the Firebase service account. */
  static get firebaseServiceAccountJson(): string {
    return getConfig().firebaseServiceAccountJson;
  }

  // ── Payments: Chapa / Stripe (optional; enable via DB + env) ───────────────

  static get chapaSecretKey(): string {
    return getConfig().chapaSecretKey;
  }

  static get chapaWebhookSecret(): string {
    return getConfig().chapaWebhookSecret;
  }

  static get stripeSecretKey(): string {
    return getConfig().stripeSecretKey;
  }

  static get stripeWebhookSecret(): string {
    return getConfig().stripeWebhookSecret;
  }

  /** When true, Stripe webhook signature verification is skipped (dev only). */
  static get stripeWebhookSkipVerify(): boolean {
    return getConfig().stripeWebhookSkipVerify;
  }

  /** Public API base for payment callbacks (no trailing slash). */
  static get financialPublicBaseUrl(): string {
    return getConfig().financialPublicBaseUrl;
  }

  static get otelExporterOtlpEndpoint(): string {
    return getConfig().otelExporterOtlpEndpoint;
  }

  static get otelServiceName(): string {
    return getConfig().otelServiceName;
  }

  static get sentryRelease(): string {
    return getConfig().sentryRelease;
  }

  /**
   * Validates required environment variables at startup. Call once before
   * starting the app (e.g. in main.ts). Throws with a clear message if any are missing.
   */
  static validateRequired(): void {
    validateEnv(process.env);
  }

  /** Test helper: clear cached parsed env so changes to process.env are re-read. */
  static __resetForTests(): void {
    cachedConfig = null;
  }
}
