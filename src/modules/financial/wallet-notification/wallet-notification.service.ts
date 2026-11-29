import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../prisma/prisma.service';
import { makeReferenceId } from '../common/reference-id.util';

@Injectable()
export class WalletNotificationService {
  constructor(private readonly prisma: PrismaService) {}

  async notify(params: {
    walletId: string;
    userId: string;
    title: string;
    message: string;
    type?: 'TRANSACTION' | 'PAYOUT' | 'TOPUP' | 'SECURITY' | 'SYSTEM';
  }) {
    return this.prisma.client.walletNotification.create({
      data: {
        referenceId: makeReferenceId('WNT'),
        walletId: params.walletId,
        userId: params.userId,
        title: params.title,
        message: params.message,
        type: params.type ?? 'TRANSACTION',
      },
    });
  }

  listForWallet(
    walletId: string,
    userId: string,
    limit: number,
    offset: number,
  ) {
    return this.prisma.client.walletNotification.findMany({
      where: { walletId, userId },
      orderBy: { createdAt: 'desc' },
      take: limit,
      skip: offset,
    });
  }

  async markRead(id: string, userId: string) {
    return this.prisma.client.walletNotification.updateMany({
      where: { id, userId },
      data: { status: 'READ', readAt: new Date() },
    });
  }
}
