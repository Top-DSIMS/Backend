import { BullModule } from '@nestjs/bullmq';
import { type DynamicModule, Global, Module } from '@nestjs/common';

const queueNames = ['email', 'sms', 'push', 'webhook-retry', 'report'] as const;

/**
 * Queues need Redis. Without `REDIS_HOST` none are registered, because every
 * queue would otherwise retry its connection and log an error forever.
 */
@Global()
@Module({})
export class QueueModule {
  static register(): DynamicModule {
    const host = process.env.REDIS_HOST?.trim();
    if (!host) return { module: QueueModule };
    return {
      module: QueueModule,
      imports: [
        BullModule.forRoot({
          connection: {
            host,
            port: Number(process.env.REDIS_PORT ?? 6379),
            password: process.env.REDIS_PASSWORD?.trim() || undefined,
          },
        }),
        ...queueNames.map((name) => BullModule.registerQueue({ name })),
      ],
      exports: [BullModule],
    };
  }
}
