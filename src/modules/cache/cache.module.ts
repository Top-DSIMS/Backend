import { CacheModule } from '@nestjs/cache-manager';
import { Global, Module } from '@nestjs/common';
import { redisStore } from 'cache-manager-ioredis-yet';

@Global()
@Module({
  imports: [
    CacheModule.registerAsync({
      isGlobal: true,
      useFactory: async () => {
        const host = process.env.REDIS_HOST?.trim();
        const port = Number(process.env.REDIS_PORT ?? 6379);
        if (!host) {
          return {
            ttl: 60_000,
          };
        }
        return {
          store: await redisStore({
            socket: { host, port },
            password: process.env.REDIS_PASSWORD?.trim() || undefined,
            ttl: 60_000,
          }),
        };
      },
    }),
  ],
  exports: [CacheModule],
})
export class AppCacheModule {}
