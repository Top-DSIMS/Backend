import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  Prisma,
  WalletAccountStatus,
  WalletOwnerType,
} from '../../../../prisma/generated/client';
import { PrismaService } from '../../../prisma/prisma.service';
import { PLATFORM_WALLET_OWNER_ID } from '../common/financial.constants';
import { makeReferenceId } from '../common/reference-id.util';
import { money } from '../common/money.util';
import { WalletLedgerService } from './wallet-ledger.service';
import { FinancialSettingsService } from '../financial-settings/financial-settings.service';

@Injectable()
export class WalletService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly ledger: WalletLedgerService,
    private readonly financialSettings: FinancialSettingsService,
  ) {}

  async getOrCreateUserWallet(userId: string) {
    const existing = await this.prisma.client.wallet.findFirst({
      where: { ownerType: 'USER', ownerId: userId },
    });
    if (existing) return existing;
    return this.prisma.client.wallet.create({
      data: {
        referenceId: makeReferenceId('WAL'),
        ownerType: WalletOwnerType.USER,
        ownerId: userId,
        status: WalletAccountStatus.ACTIVE,
      },
    });
  }

  async getOrCreatePlatformWallet() {
    const existing = await this.prisma.client.wallet.findFirst({
      where: {
        ownerType: WalletOwnerType.PLATFORM,
        ownerId: PLATFORM_WALLET_OWNER_ID,
      },
    });
    if (existing) return existing;
    return this.prisma.client.wallet.create({
      data: {
        referenceId: makeReferenceId('WAL-PLT'),
        ownerType: WalletOwnerType.PLATFORM,
        ownerId: PLATFORM_WALLET_OWNER_ID,
        status: WalletAccountStatus.ACTIVE,
      },
    });
  }

  async getOrCreatePlatformWalletTx(tx: Prisma.TransactionClient) {
    const existing = await tx.wallet.findFirst({
      where: {
        ownerType: WalletOwnerType.PLATFORM,
        ownerId: PLATFORM_WALLET_OWNER_ID,
      },
    });
    if (existing) return existing;
    return tx.wallet.create({
      data: {
        referenceId: makeReferenceId('WAL-PLT'),
        ownerType: WalletOwnerType.PLATFORM,
        ownerId: PLATFORM_WALLET_OWNER_ID,
        status: WalletAccountStatus.ACTIVE,
      },
    });
  }

  async getWalletForUserOrThrow(userId: string) {
    return this.getOrCreateUserWallet(userId);
  }

  async getWalletByReferenceForUser(referenceId: string, userId: string) {
    const w = await this.prisma.client.wallet.findFirst({
      where: { referenceId, ownerType: 'USER', ownerId: userId },
      include: { balances: true },
    });
    if (!w) throw new NotFoundException('Wallet not found');
    return w;
  }

  async getWalletByReferenceForAdmin(referenceId: string) {
    const w = await this.prisma.client.wallet.findFirst({
      where: { referenceId },
      include: { balances: true },
    });
    if (!w) throw new NotFoundException('Wallet not found');
    return w;
  }

  async listWalletsForAdmin(params: {
    limit: number;
    offset: number;
    search?: string;
  }) {
    const search = params.search?.trim();
    let ownerIds: string[] | undefined;
    if (search) {
      const users = await this.prisma.client.user.findMany({
        where: {
          OR: [
            { email: { contains: search, mode: 'insensitive' } },
            { referenceId: { contains: search, mode: 'insensitive' } },
          ],
        },
        select: { id: true },
        take: 200,
      });
      ownerIds = users.map((u) => u.id);
      if (ownerIds.length === 0) {
        return { data: [], total: 0 };
      }
    }
    const where: Prisma.WalletWhereInput = {
      ownerType: 'USER',
      ...(ownerIds ? { ownerId: { in: ownerIds } } : {}),
    };
    const [data, total] = await Promise.all([
      this.prisma.client.wallet.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        take: params.limit,
        skip: params.offset,
        include: { balances: true },
      }),
      this.prisma.client.wallet.count({ where }),
    ]);
    return { data, total };
  }

  async assertUserOwnsWallet(walletId: string, userId: string) {
    const w = await this.prisma.client.wallet.findFirst({
      where: { id: walletId, ownerType: 'USER', ownerId: userId },
    });
    if (!w) throw new ForbiddenException('Wallet not accessible');
    return w;
  }

  async listBalances(walletId: string) {
    return this.prisma.client.walletBalance.findMany({
      where: { walletId },
    });
  }

  /**
   * Admin balance adjustment: `delta` signed (positive credits available).
   */
  async adminAdjustBalanceSigned(params: {
    walletReferenceId: string;
    currencyCode: string;
    delta: string;
    description: string;
    adminUserId: string;
  }) {
    const settings = await this.financialSettings.get();
    const wallet = await this.prisma.client.wallet.findFirst({
      where: { referenceId: params.walletReferenceId },
    });
    if (!wallet) throw new NotFoundException('Wallet not found');
    const delta = money(params.delta);
    if (delta.eq(0)) throw new BadRequestException('Delta cannot be zero');

    return this.prisma.client.$transaction((tx) =>
      this.ledger.postEntry(
        tx,
        {
          walletId: wallet.id,
          currencyCode: params.currencyCode,
          type: 'ADJUSTMENT',
          sourceType: 'ADMIN_ADJUSTMENT',
          amount: delta,
          description: params.description,
          relatedEntityType: 'AdminUser',
          relatedEntityId: params.adminUserId,
        },
        settings.walletAllowNegativeBalance,
      ),
    );
  }

  async adminSetLock(params: {
    walletReferenceId: string;
    locked: boolean;
    reason?: string;
    adminUserId: string;
  }) {
    const wallet = await this.prisma.client.wallet.findFirst({
      where: { referenceId: params.walletReferenceId },
    });
    if (!wallet) throw new NotFoundException('Wallet not found');
    return this.prisma.client.wallet.update({
      where: { id: wallet.id },
      data: {
        isLocked: params.locked,
        lockReason: params.locked ? (params.reason ?? 'Locked by admin') : null,
        lockedAt: params.locked ? new Date() : null,
        lockedByUserId: params.locked ? params.adminUserId : null,
      },
    });
  }
}
