import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../../prisma/prisma.service';
import { WalletService } from '../wallet/wallet.service';
import { FinancialSettingsService } from '../financial-settings/financial-settings.service';
import { ChapaService } from '../payment-provider/chapa/chapa.service';
import { Env } from '../../../utils/env';
import { makeReferenceId } from '../common/reference-id.util';
import { money } from '../common/money.util';
import { WalletRateLimitService } from '../rate-limit/wallet-rate-limit.service';

@Injectable()
export class TopUpService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly wallets: WalletService,
    private readonly settings: FinancialSettingsService,
    private readonly chapa: ChapaService,
    private readonly rateLimit: WalletRateLimitService,
  ) {}

  async createTopUpChapa(params: {
    userId: string;
    userEmail: string;
    amount: string;
    currencyCode: string;
    returnUrl?: string;
  }) {
    const s = await this.settings.get();
    if (!s.topUpEnabled) throw new BadRequestException('Top-up disabled');
    await this.rateLimit.assertWithinLimit({
      userId: params.userId,
      requestType: 'TOPUP',
    });
    const wallet = await this.wallets.getOrCreateUserWallet(params.userId);
    const ref = makeReferenceId('TOP');
    const callbackUrl = `${Env.financialPublicBaseUrl}/api/v1/financial/webhooks/chapa/callback`;
    const topUp = await this.prisma.client.walletTopUpRequest.create({
      data: {
        referenceId: ref,
        userId: params.userId,
        walletId: wallet.id,
        amount: money(params.amount),
        currencyCode: params.currencyCode.toUpperCase(),
        paymentMethod: 'CHAPA',
        providerSlug: 'chapa',
        status: 'PENDING',
      },
    });
    const init = await this.chapa.initializeTransaction({
      amount: params.amount,
      currency: params.currencyCode.toUpperCase(),
      email: params.userEmail,
      txRef: ref,
      callbackUrl,
      returnUrl: params.returnUrl,
      customization: { title: 'Wallet top-up' },
    });
    await this.prisma.client.walletTopUpRequest.update({
      where: { id: topUp.id },
      data: {
        paymentUrl: init.checkoutUrl,
        status: 'PROCESSING',
        externalTransactionId: init.txRef,
      },
    });
    await this.rateLimit.recordSuccess({
      userId: params.userId,
      walletId: wallet.id,
      requestType: 'TOPUP',
      requestReferenceId: ref,
    });
    return { referenceId: ref, checkoutUrl: init.checkoutUrl };
  }

  async status(referenceId: string, userId: string) {
    const row = await this.prisma.client.walletTopUpRequest.findFirst({
      where: { referenceId, userId },
    });
    if (!row) throw new NotFoundException('Top-up not found');
    return row;
  }

  async listAdmin(limit: number, offset: number) {
    const [data, total] = await Promise.all([
      this.prisma.client.walletTopUpRequest.findMany({
        orderBy: { createdAt: 'desc' },
        take: limit,
        skip: offset,
      }),
      this.prisma.client.walletTopUpRequest.count(),
    ]);
    return { data, total };
  }

  async cancelAdmin(referenceId: string) {
    const row = await this.prisma.client.walletTopUpRequest.findFirst({
      where: { referenceId },
    });
    if (!row) throw new NotFoundException('Top-up not found');
    if (row.status !== 'PENDING' && row.status !== 'PROCESSING') {
      throw new BadRequestException(
        'Only PENDING or PROCESSING top-ups can be cancelled',
      );
    }
    return this.prisma.client.walletTopUpRequest.update({
      where: { id: row.id },
      data: {
        status: 'CANCELLED',
        notes: 'Cancelled by admin',
      },
    });
  }
}
