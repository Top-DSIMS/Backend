import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../../prisma/prisma.service';

@Injectable()
export class WebhookEventService {
  private readonly logger = new Logger(WebhookEventService.name);

  constructor(private readonly prisma: PrismaService) {}

  async executeWithRetry(params: {
    providerSlug: string;
    externalEventId: string;
    payload: object;
    signatureValid: boolean;
    maxRetries: number;
    handler: () => Promise<void>;
  }): Promise<void> {
    const {
      providerSlug,
      externalEventId,
      payload,
      signatureValid,
      maxRetries,
      handler,
    } = params;
    const existing = await this.prisma.client.webhookEvent.findUnique({
      where: {
        providerSlug_externalEventId: { providerSlug, externalEventId },
      },
    });
    if (existing?.status === 'SUCCESS') {
      this.logger.log(
        `Webhook ${providerSlug}/${externalEventId} already processed`,
      );
      return;
    }

    await this.prisma.client.webhookEvent.upsert({
      where: {
        providerSlug_externalEventId: { providerSlug, externalEventId },
      },
      create: {
        providerSlug,
        eventType: 'payment',
        externalEventId,
        signatureValid,
        payload: payload as object,
        status: 'PROCESSING',
      },
      update: {
        status: 'PROCESSING',
        signatureValid,
        payload: payload as object,
      },
    });

    try {
      await handler();
      await this.prisma.client.webhookEvent.update({
        where: {
          providerSlug_externalEventId: { providerSlug, externalEventId },
        },
        data: { status: 'SUCCESS', processedAt: new Date(), lastError: null },
      });
    } catch (e) {
      const err = e instanceof Error ? e.message : String(e);
      const row = await this.prisma.client.webhookEvent.findUnique({
        where: {
          providerSlug_externalEventId: { providerSlug, externalEventId },
        },
      });
      const nextRetry =
        row?.retryCount != null && row.retryCount + 1 < maxRetries;
      const backoffMs = Math.min(
        60_000,
        2000 * Math.pow(2, row?.retryCount ?? 0),
      );
      await this.prisma.client.webhookEvent.update({
        where: {
          providerSlug_externalEventId: { providerSlug, externalEventId },
        },
        data: {
          status: nextRetry ? 'PENDING' : 'FAILED',
          retryCount: { increment: 1 },
          lastError: err,
          nextRetryAt: nextRetry ? new Date(Date.now() + backoffMs) : null,
        },
      });
      throw e;
    }
  }

  async processPendingRetries(providerSlug: string, maxRetries: number) {
    const now = new Date();
    const pending = await this.prisma.client.webhookEvent.findMany({
      where: {
        providerSlug,
        status: 'PENDING',
        nextRetryAt: { lte: now },
        retryCount: { lt: maxRetries },
      },
      take: 50,
    });
    return { count: pending.length, ids: pending.map((p) => p.id) };
  }
}
