import { Injectable } from '@nestjs/common';
import { AfroSmsService } from './sms/afro-sms.service';
import { EmailService, SendEmailOptions } from './email/email.service';
import { FcmPushService } from './push/fcm-push.service';

@Injectable()
export class NotificationSenderService {
  constructor(
    private readonly afroSms: AfroSmsService,
    private readonly email: EmailService,
    private readonly fcmPush: FcmPushService,
  ) {}

  /** Channels whose credentials are present; the others cannot deliver. */
  isConfigured(channel: 'SMS' | 'EMAIL' | 'PUSH'): boolean {
    if (channel === 'SMS') return this.afroSms.isConfigured();
    if (channel === 'EMAIL') return this.email.isConfigured();
    return this.fcmPush.isConfigured();
  }

  /**
   * Send an SMS to one recipient via AfroSMS.
   * @param to   E.164 or local phone number (e.g. "+251911234567")
   * @param message  Plain-text message body
   */
  sendSms(to: string, message: string): Promise<void> {
    return this.afroSms.send(to, message);
  }

  /**
   * Send a transactional email via the configured mail provider.
   * @param to      Single address or array of addresses
   * @param subject Email subject line
   * @param html    HTML body
   * @param text    Optional plain-text fallback
   */
  sendEmail(
    to: string | string[],
    subject: string,
    html: string,
    text?: string,
  ): Promise<void> {
    const options: SendEmailOptions = { to, subject, html, text };
    return this.email.send(options);
  }

  /**
   * Send a Firebase Cloud Messaging push notification to a device.
   * @param fcmToken  Device registration token
   * @param title     Notification title
   * @param body      Notification body
   * @param data      Optional key-value data payload
   */
  sendPush(
    fcmToken: string,
    title: string,
    body: string,
    data?: Record<string, string>,
  ): Promise<void> {
    return this.fcmPush.send(fcmToken, title, body, data);
  }
}
