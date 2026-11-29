import { Injectable, OnModuleInit } from '@nestjs/common';
import * as admin from 'firebase-admin';
import type { App } from 'firebase-admin/app';
import { LoggerService } from '../../../logger/logger.service';
import { Env } from '../../../utils/env';

@Injectable()
export class FcmPushService implements OnModuleInit {
  private readonly context = FcmPushService.name;
  private app: App | null = null;

  constructor(private readonly logger: LoggerService) {}

  onModuleInit(): void {
    const raw = Env.firebaseServiceAccountJson;
    if (!raw) {
      this.logger.warn(
        'FIREBASE_SERVICE_ACCOUNT_JSON is not set — FCM push notifications are disabled',
        this.context,
      );
      return;
    }

    try {
      const json = raw.startsWith('{')
        ? raw
        : Buffer.from(raw, 'base64').toString('utf-8');

      const serviceAccount = JSON.parse(json) as admin.ServiceAccount;

      this.app = admin.initializeApp(
        { credential: admin.credential.cert(serviceAccount) },
        Env.firebaseAdminAppName,
      );

      this.logger.log('Firebase Admin SDK initialized for FCM', this.context);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      this.logger.error(
        `Failed to initialize Firebase Admin SDK: ${msg}`,
        undefined,
        this.context,
      );
    }
  }

  async send(
    fcmToken: string,
    title: string,
    body: string,
    data?: Record<string, string>,
  ): Promise<void> {
    if (!this.app) {
      this.logger.warn(
        'FCM push skipped — Firebase not initialized',
        this.context,
      );
      return;
    }

    try {
      const messageId = await admin.messaging(this.app).send({
        token: fcmToken,
        notification: { title, body },
        ...(data ? { data } : {}),
      });

      this.logger.log(
        `FCM push sent to token ...${fcmToken.slice(-8)} — messageId: ${messageId}`,
        this.context,
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      this.logger.error(
        `FCM push failed for token ...${fcmToken.slice(-8)}: ${msg}`,
        undefined,
        this.context,
      );
      throw new Error(`FCM push failed: ${msg}`);
    }
  }
}
