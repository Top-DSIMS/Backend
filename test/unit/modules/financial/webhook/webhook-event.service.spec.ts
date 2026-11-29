import { WebhookEventService } from '@/modules/financial/webhook/webhook-event.service';
import { PrismaService } from '@/prisma/prisma.service';

describe('WebhookEventService', () => {
  it('executeWithRetry returns without calling handler when event already SUCCESS', async () => {
    const handler = jest.fn();
    const findUnique = jest
      .fn()
      .mockResolvedValueOnce({ status: 'SUCCESS' })
      .mockResolvedValue({ status: 'SUCCESS' });
    const upsert = jest.fn();
    const update = jest.fn();

    const prisma = {
      client: {
        webhookEvent: { findUnique, upsert, update },
      },
    } as unknown as PrismaService;

    const service = new WebhookEventService(prisma);

    await service.executeWithRetry({
      providerSlug: 'stripe',
      externalEventId: 'evt_1',
      payload: { x: 1 },
      signatureValid: true,
      maxRetries: 3,
      handler,
    });

    expect(handler).not.toHaveBeenCalled();
    expect(upsert).not.toHaveBeenCalled();
    expect(update).not.toHaveBeenCalled();
  });

  it('executeWithRetry runs handler and marks SUCCESS', async () => {
    const handler = jest.fn().mockResolvedValue(undefined);
    const findUnique = jest.fn().mockResolvedValue(null);
    const upsert = jest.fn().mockResolvedValue({});
    const update = jest.fn().mockResolvedValue({});

    const prisma = {
      client: {
        webhookEvent: { findUnique, upsert, update },
      },
    } as unknown as PrismaService;

    const service = new WebhookEventService(prisma);

    await service.executeWithRetry({
      providerSlug: 'stripe',
      externalEventId: 'evt_2',
      payload: { paid: true },
      signatureValid: true,
      maxRetries: 3,
      handler,
    });

    expect(handler).toHaveBeenCalledTimes(1);
    expect(upsert).toHaveBeenCalled();
    expect(update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          status: 'SUCCESS',
        }),
      }),
    );
  });
});
