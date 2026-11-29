import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../../prisma/prisma.service';
import { makeReferenceId } from '../common/reference-id.util';

@Injectable()
export class WalletSharingService {
  constructor(private readonly prisma: PrismaService) {}

  async createShare(params: {
    ownerUserId: string;
    sharedWithUserId: string;
    walletReferenceId: string;
    permission: 'VIEW' | 'VIEW_AND_EXPORT' | 'FULL';
    message?: string;
  }) {
    const wallet = await this.prisma.client.wallet.findFirst({
      where: {
        referenceId: params.walletReferenceId,
        ownerType: 'USER',
        ownerId: params.ownerUserId,
      },
    });
    if (!wallet) throw new NotFoundException('Wallet not found');
    return this.prisma.client.walletSharing.create({
      data: {
        referenceId: makeReferenceId('SHR'),
        walletId: wallet.id,
        ownerUserId: params.ownerUserId,
        sharedWithUserId: params.sharedWithUserId,
        permission: params.permission,
        status: 'PENDING',
      },
    });
  }

  async accept(referenceId: string, userId: string) {
    const row = await this.prisma.client.walletSharing.findFirst({
      where: { referenceId, sharedWithUserId: userId, status: 'PENDING' },
    });
    if (!row) throw new NotFoundException('Share not found');
    return this.prisma.client.walletSharing.update({
      where: { id: row.id },
      data: { status: 'ACTIVE', acceptedAt: new Date() },
    });
  }

  async revoke(referenceId: string, ownerUserId: string) {
    const row = await this.prisma.client.walletSharing.findFirst({
      where: { referenceId, ownerUserId },
    });
    if (!row) throw new NotFoundException('Share not found');
    return this.prisma.client.walletSharing.update({
      where: { id: row.id },
      data: { status: 'REVOKED', revokedAt: new Date() },
    });
  }

  listSharedWithMe(userId: string) {
    return this.prisma.client.walletSharing.findMany({
      where: { sharedWithUserId: userId, status: 'ACTIVE' },
      include: { wallet: true },
    });
  }
}
