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

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

/** `SENT` = stored (in-app) or accepted by the provider, never merely attempted. */
export type DeliveryStatus = 'SENT' | 'SKIPPED' | 'FAILED';

export interface ChannelResult {
  channel: NotificationChannel;
  status: DeliveryStatus;
  reason?: string;
}

export interface RecipientResult {
  recipientId: string;
  channels: ChannelResult[];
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
   * A failure on one channel never blocks the others; the outcome of each is returned.
   */
  async dispatch(payload: DispatchPayload): Promise<ChannelResult[]> {
    const user = await this.prisma.client.user.findUnique({
      where: { id: payload.recipientId },
      select: { email: true, phoneNumber: true, fcmToken: true },
    });

    if (!user) {
      this.logger.warn(
        `NotificationDispatcher: recipient ${payload.recipientId} not found — skipping`,
        this.context,
      );
      return payload.channels.map((channel) => ({
        channel,
        status: 'SKIPPED',
        reason: 'Recipient not found',
      }));
    }

    return Promise.all(
      payload.channels.map((channel) => this.deliver(channel, payload, user)),
    );
  }

  private async deliver(
    channel: NotificationChannel,
    payload: DispatchPayload,
    user: {
      email: string | null;
      phoneNumber: string | null;
      fcmToken: string | null;
    },
  ): Promise<ChannelResult> {
    const { recipientId, title, content } = payload;
    const skipped = (reason: string): ChannelResult => {
      this.logger.debug(
        `NotificationDispatcher: ${channel} skipped for ${recipientId} — ${reason}`,
        this.context,
      );
      return { channel, status: 'SKIPPED', reason };
    };

    try {
      if (channel === NotificationChannel.IN_APP) {
        await this.notificationService.dispatch({
          recipientId,
          senderId: payload.senderId,
          title,
          content,
          entityType: payload.entityType,
          entityId: payload.entityId,
        });
        return { channel, status: 'SENT' };
      }

      if (!this.sender.isConfigured(channel)) {
        return skipped(`${channel} provider is not configured`);
      }
      switch (channel) {
        case NotificationChannel.SMS:
          if (!user.phoneNumber) return skipped('no phone number');
          await this.sender.sendSms(user.phoneNumber, `${title}: ${content}`);
          break;
        case NotificationChannel.EMAIL:
          if (!user.email) return skipped('no email address');
          await this.sender.sendEmail(
            user.email,
            title,
            payload.html ?? `<p>${escapeHtml(content)}</p>`,
            content,
          );
          break;
        case NotificationChannel.PUSH:
          if (!user.fcmToken) return skipped('no registered device');
          await this.sender.sendPush(user.fcmToken, title, content);
          break;
      }
      return { channel, status: 'SENT' };
    } catch (err) {
      const reason = err instanceof Error ? err.message : String(err);
      this.logger.error(
        `NotificationDispatcher: ${channel} failed for ${recipientId}: ${reason}`,
        undefined,
        this.context,
      );
      return { channel, status: 'FAILED', reason: 'Delivery failed' };
    }
  }

  /**
   * Dispatch to multiple recipients in parallel and report each outcome.
   * Individual failures are logged but do not throw.
   */
  async dispatchMany(
    recipientIds: string[],
    payload: Omit<DispatchPayload, 'recipientId'>,
  ): Promise<RecipientResult[]> {
    return Promise.all(
      recipientIds.map(async (recipientId) => {
        try {
          return {
            recipientId,
            channels: await this.dispatch({ ...payload, recipientId }),
          };
        } catch (err) {
          this.logger.error(
            `NotificationDispatcher: dispatch failed for ${recipientId}: ${String(err)}`,
            undefined,
            this.context,
          );
          return {
            recipientId,
            channels: payload.channels.map(
              (channel): ChannelResult => ({
                channel,
                status: 'FAILED',
                reason: 'Delivery failed',
              }),
            ),
          };
        }
      }),
    );
  }
}
