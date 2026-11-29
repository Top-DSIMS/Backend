import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { LoggerService } from '../../logger/logger.service';
import { NotificationSenderService } from '../notification-sender/notification-sender.service';
import { NotificationService } from './notification.service';

export enum NotificationChannel {
  IN_APP = 'IN_APP',
  SMS = 'SMS',
  EMAIL = 'EMAIL',
  PUSH = 'PUSH',
}

export interface DispatchPayload {
  /** User.id of the recipient */
  recipientId: string;
  /** Optional User.id of the actor who triggered the notification */
  senderId?: string;
  title: string;
  /** Plain-text body — used for SMS and in-app */
  content: string;
  /** HTML body for email — falls back to content if omitted */
  html?: string;
  /** Prisma NotificationEntityType string value */
  entityType: string;
  /** UUID of the related entity */
  entityId: string;
  /** Which delivery channels to use */
  channels: NotificationChannel[];
}

@Injectable()
export class NotificationDispatcherService {
  private readonly context = NotificationDispatcherService.name;

  constructor(
    private readonly prisma: PrismaService,
    private readonly notificationService: NotificationService,
    private readonly sender: NotificationSenderService,
    private readonly logger: LoggerService,
  ) {}

  /**
   * Dispatch a notification to a single recipient across the requested channels.
   * Uses Promise.allSettled so a failure on one channel never blocks the others.
   */
  async dispatch(payload: DispatchPayload): Promise<void> {
    const {
      recipientId,
      senderId,
      title,
      content,
      html,
      entityType,
      entityId,
      channels,
    } = payload;

    // Fetch recipient contact info in a single query
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const db = this.prisma.client as any;
    const user = await db.user.findUnique({
      where: { id: recipientId },
      select: { email: true, phoneNumber: true, fcmToken: true },
    });

    if (!user) {
      this.logger.warn(
        `NotificationDispatcher: recipient ${recipientId} not found — skipping`,
        this.context,
      );
      return;
    }

    const tasks: Promise<unknown>[] = [];

    for (const channel of channels) {
      switch (channel) {
        case NotificationChannel.IN_APP:
          tasks.push(
            this.notificationService.dispatch({
              recipientId,
              senderId,
              title,
              content,
              entityType,
              entityId,
            }),
          );
          break;

        case NotificationChannel.SMS:
          if (user.phoneNumber) {
            tasks.push(
              this.sender.sendSms(user.phoneNumber, `${title}: ${content}`),
            );
          } else {
            this.logger.warn(
              `NotificationDispatcher: SMS skipped for ${recipientId} — no phone number`,
              this.context,
            );
          }
          break;

        case NotificationChannel.EMAIL:
          if (user.email) {
            const htmlBody = html ?? `<p>${content}</p>`;
            tasks.push(
              this.sender.sendEmail(user.email, title, htmlBody, content),
            );
          } else {
            this.logger.warn(
              `NotificationDispatcher: email skipped for ${recipientId} — no email`,
              this.context,
            );
          }
          break;

        case NotificationChannel.PUSH:
          if (user.fcmToken) {
            tasks.push(this.sender.sendPush(user.fcmToken, title, content));
          } else {
            this.logger.warn(
              `NotificationDispatcher: push skipped for ${recipientId} — no FCM token`,
              this.context,
            );
          }
          break;
      }
    }

    const results = await Promise.allSettled(tasks);
    results.forEach((result, i) => {
      if (result.status === 'rejected') {
        this.logger.error(
          `NotificationDispatcher: channel[${i}] failed for ${recipientId}: ${String(result.reason)}`,
          undefined,
          this.context,
        );
      }
    });
  }

  /**
   * Dispatch to multiple recipients in parallel.
   * Individual failures are logged but do not throw.
   */
  async dispatchMany(
    recipientIds: string[],
    payload: Omit<DispatchPayload, 'recipientId'>,
  ): Promise<void> {
    const results = await Promise.allSettled(
      recipientIds.map((recipientId) =>
        this.dispatch({ ...payload, recipientId }),
      ),
    );
    results.forEach((result, i) => {
      if (result.status === 'rejected') {
        this.logger.error(
          `NotificationDispatcher: dispatchMany failed for recipient[${i}]: ${String(result.reason)}`,
          undefined,
          this.context,
        );
      }
    });
  }
}
