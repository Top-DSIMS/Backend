import { Injectable, HttpException, HttpStatus } from '@nestjs/common';
import { PrismaService } from '../../../prisma/prisma.service';
import { FinancialSettingsService } from '../financial-settings/financial-settings.service';
import { makeReferenceId } from '../common/reference-id.util';

@Injectable()
export class WalletRateLimitService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly settings: FinancialSettingsService,
  ) {}

  async assertWithinLimit(params: {
    userId: string;
    walletId?: string;
    requestType: 'TOPUP' | 'PAYOUT' | 'EXPORT' | 'SHARE' | 'OTHER';
  }) {
    const s = await this.settings.get();
    const windowStart = new Date(
      Date.now() - s.rateLimitWindowMinutes * 60_000,
    );
    const count = await this.prisma.client.walletRequestHistory.count({
      where: {
        userId: params.userId,
        requestType: params.requestType,
        createdAt: { gte: windowStart },
      },
    });
    if (count >= s.rateLimitMaxRequestsPerType) {
      await this.prisma.client.walletRequestHistory.create({
        data: {
          referenceId: makeReferenceId('REQ'),
          userId: params.userId,
          walletId: params.walletId,
          requestType: params.requestType,
          status: 'RATE_LIMITED',
          rateLimitedAt: new Date(),
        },
      });
      throw new HttpException(
        'Rate limit exceeded',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
  }

  async recordSuccess(params: {
    userId: string;
    walletId?: string;
    requestType: 'TOPUP' | 'PAYOUT' | 'EXPORT' | 'SHARE' | 'OTHER';
    requestReferenceId?: string;
  }) {
    await this.prisma.client.walletRequestHistory.create({
      data: {
        referenceId: makeReferenceId('REQ'),
        userId: params.userId,
        walletId: params.walletId,
        requestType: params.requestType,
        status: 'SUCCESS',
        requestReferenceId: params.requestReferenceId,
      },
    });
  }

  async getStatsForUser(
    userId: string,
    requestType: 'TOPUP' | 'PAYOUT' | 'EXPORT' | 'SHARE' | 'OTHER',
  ) {
    const s = await this.settings.get();
    const windowStart = new Date(
      Date.now() - s.rateLimitWindowMinutes * 60_000,
    );
    const whereBase = {
      userId,
      requestType,
      createdAt: { gte: windowStart },
    } as const;
    const [totalInWindow, successCount, rateLimitedCount] = await Promise.all([
      this.prisma.client.walletRequestHistory.count({ where: whereBase }),
      this.prisma.client.walletRequestHistory.count({
        where: { ...whereBase, status: 'SUCCESS' },
      }),
      this.prisma.client.walletRequestHistory.count({
        where: { ...whereBase, status: 'RATE_LIMITED' },
      }),
    ]);
    return {
      windowMinutes: s.rateLimitWindowMinutes,
      maxRequestsPerWindow: s.rateLimitMaxRequestsPerType,
      totalCountInWindow: totalInWindow,
      successCount,
      rateLimitedCount,
      remainingApprox: Math.max(
        0,
        s.rateLimitMaxRequestsPerType - totalInWindow,
      ),
    };
  }
}
