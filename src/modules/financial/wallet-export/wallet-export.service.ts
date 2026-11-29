import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../../prisma/prisma.service';
import { WalletService } from '../wallet/wallet.service';

@Injectable()
export class WalletExportService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly wallets: WalletService,
  ) {}

  async exportUserWalletJson(userId: string) {
    const wallet = await this.wallets.getOrCreateUserWallet(userId);
    const [balances, ledger] = await Promise.all([
      this.prisma.client.walletBalance.findMany({
        where: { walletId: wallet.id },
      }),
      this.prisma.client.walletLedgerEntry.findMany({
        where: { walletId: wallet.id },
        orderBy: { createdAt: 'desc' },
        take: 5000,
      }),
    ]);
    return {
      wallet: { referenceId: wallet.referenceId, ownerType: wallet.ownerType },
      balances,
      ledger,
    };
  }

  async exportWalletJsonByReference(walletReferenceId: string) {
    const wallet = await this.prisma.client.wallet.findFirst({
      where: { referenceId: walletReferenceId },
    });
    if (!wallet) throw new NotFoundException('Wallet not found');
    const [balances, ledger] = await Promise.all([
      this.prisma.client.walletBalance.findMany({
        where: { walletId: wallet.id },
      }),
      this.prisma.client.walletLedgerEntry.findMany({
        where: { walletId: wallet.id },
        orderBy: { createdAt: 'desc' },
        take: 5000,
      }),
    ]);
    return {
      wallet: {
        referenceId: wallet.referenceId,
        ownerType: wallet.ownerType,
        ownerId: wallet.ownerId,
        status: wallet.status,
        isLocked: wallet.isLocked,
      },
      balances,
      ledger,
    };
  }
}
