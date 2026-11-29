import { BullModule } from '@nestjs/bullmq';
import { Global, Module } from '@nestjs/common';

const queueNames = ['email', 'sms', 'push', 'webhook-retry', 'report'] as const;

@Global()
@Module({
  imports: [
    BullModule.forRoot({
      connection: {
        host: process.env.REDIS_HOST ?? '127.0.0.1',
        port: Number(process.env.REDIS_PORT ?? 6379),
        password: process.env.REDIS_PASSWORD?.trim() || undefined,
      },
    }),
    ...queueNames.map((name) => BullModule.registerQueue({ name })),
  ],
  exports: [BullModule],
})
export class QueueModule {}
