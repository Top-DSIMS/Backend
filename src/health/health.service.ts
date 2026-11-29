import { Injectable } from '@nestjs/common';
import * as nodemailer from 'nodemailer';
import * as admin from 'firebase-admin';
import { PrismaService } from '../prisma/prisma.service';
import { Env } from '../utils/env';

export type CheckStatus = 'ok' | 'degraded' | 'down';

export interface ServiceCheck {
  status: CheckStatus;
  latencyMs?: number;
  message?: string;
}

export interface HealthDetail {
  status: CheckStatus;
  timestamp: string;
  uptime: number;
  service: string;
  environment: string;
  version: string;
  checks: {
    database: ServiceCheck;
    smtp: ServiceCheck;
    sms: ServiceCheck;
    fcm: ServiceCheck;
    storage: ServiceCheck;
  };
}

@Injectable()
export class HealthService {
  constructor(private readonly prisma: PrismaService) {}

  async getHealth(): Promise<HealthDetail> {
    const [database, smtp, sms, fcm, storage] = await Promise.all([
      this.checkDatabase(),
      this.checkSmtp(),
      this.checkSms(),
      this.checkFcm(),
      this.checkStorage(),
    ]);

    const checks = { database, smtp, sms, fcm, storage };

    const statuses = Object.values(checks).map((c) => c.status);
    const overallStatus: CheckStatus = statuses.includes('down')
      ? 'down'
      : statuses.includes('degraded')
        ? 'degraded'
        : 'ok';

    return {
      status: overallStatus,
      timestamp: new Date().toISOString(),
      uptime: Math.floor(process.uptime()),
      service: Env.appName,
      environment: Env.nodeEnv,
      version: process.env.npm_package_version ?? '0.0.1',
      checks,
    };
  }

  // ── Individual probes ────────────────────────────────────────────────────────

  private async checkDatabase(): Promise<ServiceCheck> {
    const start = Date.now();
    try {
      await this.prisma.client.$queryRaw`SELECT 1`;
      return { status: 'ok', latencyMs: Date.now() - start };
    } catch (err) {
      return {
        status: 'down',
        latencyMs: Date.now() - start,
        message: err instanceof Error ? err.message : 'Unknown database error',
      };
    }
  }

  private async checkSmtp(): Promise<ServiceCheck> {
    const start = Date.now();
    const host = process.env.BREVO_SMTP_HOST?.trim() ?? 'smtp-relay.brevo.com';
    const port = parseInt(process.env.BREVO_SMTP_PORT ?? '587', 10);
    const user = process.env.BREVO_SMTP_USERNAME?.trim() ?? '';
    const pass = process.env.BREVO_SMTP_PASSWORD?.trim() ?? '';

    if (!user || !pass) {
      return { status: 'degraded', message: 'SMTP credentials not configured' };
    }

    try {
      const transporter = nodemailer.createTransport({
        host,
        port,
        secure: false,
        auth: { user, pass },
        connectionTimeout: 5000,
        greetingTimeout: 5000,
      });
      await transporter.verify();
      transporter.close();
      return { status: 'ok', latencyMs: Date.now() - start };
    } catch (err) {
      return {
        status: 'down',
        latencyMs: Date.now() - start,
        message:
          err instanceof Error ? err.message : 'SMTP verification failed',
      };
    }
  }

  private async checkSms(): Promise<ServiceCheck> {
    const start = Date.now();
    const token = process.env.AFRO_SMS_TOKEN?.trim() ?? '';

    if (!token) {
      return { status: 'degraded', message: 'AFRO_SMS_TOKEN not configured' };
    }

    try {
      const res = await fetch('https://api.afromessage.com/api/balance', {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: 'application/json',
        },
        signal: AbortSignal.timeout(5000),
      });

      if (res.ok || res.status === 401) {
        // 401 means the token was recognized (auth failed, not network down)
        return {
          status: res.ok ? 'ok' : 'degraded',
          latencyMs: Date.now() - start,
          message: res.ok ? undefined : `HTTP ${res.status}`,
        };
      }

      return {
        status: 'down',
        latencyMs: Date.now() - start,
        message: `AfroSMS API returned HTTP ${res.status}`,
      };
    } catch (err) {
      return {
        status: 'down',
        latencyMs: Date.now() - start,
        message: err instanceof Error ? err.message : 'AfroSMS unreachable',
      };
    }
  }

  private async checkFcm(): Promise<ServiceCheck> {
    const raw = process.env.FIREBASE_SERVICE_ACCOUNT_JSON?.trim() ?? '';

    if (!raw) {
      return {
        status: 'degraded',
        message: 'FIREBASE_SERVICE_ACCOUNT_JSON not configured',
      };
    }

    try {
      // Resolve the named app if it was already initialized by FcmPushService
      const app =
        admin.apps.find((a) => a?.name === Env.firebaseAdminAppName) ?? null;
      if (app) {
        // App is initialized — FCM is reachable
        return { status: 'ok' };
      }

      // Try to parse the credential without re-initializing
      const json = raw.startsWith('{')
        ? raw
        : Buffer.from(raw, 'base64').toString('utf-8');
      JSON.parse(json); // throws if malformed
      return {
        status: 'ok',
        message: 'Credential parseable (app not yet initialized)',
      };
    } catch (err) {
      return {
        status: 'down',
        message:
          err instanceof Error
            ? err.message
            : 'Firebase credential invalid or unparseable',
      };
    }
  }

  private checkStorage(): Promise<ServiceCheck> {
    const type = Env.storageType;

    if (type === 's3') {
      const hasKey = !!process.env.AWS_ACCESS_KEY_ID?.trim();
      const hasSecret = !!process.env.AWS_SECRET_ACCESS_KEY?.trim();
      const hasBucket = !!process.env.AWS_STORAGE_BUCKET_NAME?.trim();

      if (!hasKey || !hasSecret || !hasBucket) {
        return Promise.resolve({
          status: 'degraded',
          message:
            'S3 storage — missing AWS_ACCESS_KEY_ID, AWS_SECRET_ACCESS_KEY, or AWS_STORAGE_BUCKET_NAME',
        });
      }

      return Promise.resolve({
        status: 'ok',
        message: `s3 (${Env.awsBucket})`,
      });
    }

    // local storage — just confirm the upload path is set
    return Promise.resolve({
      status: 'ok',
      message: `local (${Env.localUploadPath})`,
    });
  }
}
