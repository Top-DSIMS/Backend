import { CACHE_MANAGER } from '@nestjs/cache-manager';
import { Inject, Injectable } from '@nestjs/common';
import { Cache } from 'cache-manager';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class FeatureFlagService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(CACHE_MANAGER) private readonly cache: Cache,
  ) {}

  async isEnabled(key: string): Promise<boolean> {
    const cacheKey = `feature-flag:${key}`;
    const cached = await this.cache.get<boolean>(cacheKey);
    if (typeof cached === 'boolean') return cached;

    const prisma = this.prisma as unknown as {
      featureFlag: {
        findUnique: (arg: {
          where: { key: string };
        }) => Promise<{ enabled: boolean } | null>;
      };
    };
    const flag = await prisma.featureFlag.findUnique({ where: { key } });
    const value = flag?.enabled ?? false;
    await this.cache.set(cacheKey, value, 60_000);
    return value;
  }
}
