import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../../prisma/prisma.service';
import { WalletService } from '../wallet/wallet.service';
import { FinancialSettingsService } from '../financial-settings/financial-settings.service';
import { WalletLedgerService } from '../wallet/wallet-ledger.service';
import { makeReferenceId } from '../common/reference-id.util';
import { money } from '../common/money.util';

@Injectable()
export class PayoutService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly wallets: WalletService,
    private readonly settings: FinancialSettingsService,
    private readonly ledger: WalletLedgerService,
  ) {}

  async createRequest(params: {
    userId: string;
    amount: string;
    currencyCode: string;
    bankAccountReferenceId?: string;
    reason?: string;
  }) {
    const s = await this.settings.get();
    if (!s.payoutEnabled) throw new BadRequestException('Payout disabled');
    const wallet = await this.wallets.getOrCreateUserWallet(params.userId);
    const bal = await this.prisma.client.walletBalance.findUnique({
      where: {
        walletId_currencyCode: {
          walletId: wallet.id,
          currencyCode: params.currencyCode.toUpperCase(),
        },
      },
    });
    const amt = money(params.amount);
    if (!bal || bal.available.lt(amt)) {
      throw new BadRequestException('Insufficient balance');
    }
    const pending = await this.prisma.client.walletPayoutRequest.count({
      where: {
        userId: params.userId,
        status: { in: ['PENDING', 'APPROVED', 'PROCESSING'] },
      },
    });
    if (pending >= s.maxPendingPayouts) {
      throw new BadRequestException('Too many pending payouts');
    }
    return this.prisma.client.walletPayoutRequest.create({
      data: {
        referenceId: makeReferenceId('PAY'),
        userId: params.userId,
        walletId: wallet.id,
        requestedAmount: amt,
        currencyCode: params.currencyCode.toUpperCase(),
        status: s.payoutRequiresApproval ? 'PENDING' : 'APPROVED',
        payoutBankAccountReferenceId: params.bankAccountReferenceId,
        reason: params.reason,
      },
    });
  }

  async approve(referenceId: string, adminUserId: string) {
    const row = await this.prisma.client.walletPayoutRequest.findFirst({
      where: { referenceId },
    });
    if (!row) throw new NotFoundException('Payout not found');
    if (row.status !== 'PENDING') {
      throw new BadRequestException('Invalid payout status');
    }
    return this.prisma.client.walletPayoutRequest.update({
      where: { id: row.id },
      data: { status: 'APPROVED', processedByUserId: adminUserId },
    });
  }

  async reject(referenceId: string, adminUserId: string, notes?: string) {
    const row = await this.prisma.client.walletPayoutRequest.findFirst({
      where: { referenceId },
    });
    if (!row) throw new NotFoundException('Payout not found');
    if (row.status === 'COMPLETED' || row.status === 'REJECTED') {
      throw new BadRequestException('Payout cannot be rejected in this state');
    }
    return this.prisma.client.walletPayoutRequest.update({
      where: { id: row.id },
      data: {
        status: 'REJECTED',
        processedByUserId: adminUserId,
        adminNotes: notes,
        processedAt: new Date(),
      },
    });
  }

  /**
   * Posts a {@link WalletLedgerService} PAYOUT entry and marks the request COMPLETED.
   * Caller must have approved the payout when approval is required.
   */
  async process(referenceId: string, adminUserId: string) {
    const s = await this.settings.get();
    if (!s.payoutEnabled) throw new BadRequestException('Payout disabled');
    const row = await this.prisma.client.walletPayoutRequest.findFirst({
      where: { referenceId },
    });
    if (!row) throw new NotFoundException('Payout not found');
    if (row.status !== 'APPROVED') {
      throw new BadRequestException(
        'Payout must be APPROVED before processing',
      );
    }
    const wallet = await this.prisma.client.wallet.findUnique({
      where: { id: row.walletId },
    });
    if (!wallet) throw new NotFoundException('Wallet not found');
    if (wallet.isLocked) {
      throw new BadRequestException('Wallet is locked');
    }

    await this.prisma.client.$transaction(async (tx) => {
      await this.ledger.postEntry(
        tx,
        {
          walletId: row.walletId,
          currencyCode: row.currencyCode,
          type: 'PAYOUT',
          sourceType: 'PAYOUT',
          amount: row.requestedAmount,
          description: `Payout ${row.referenceId}`,
          relatedEntityType: 'WalletPayoutRequest',
          relatedEntityId: row.id,
        },
        s.walletAllowNegativeBalance,
      );
      await tx.walletPayoutRequest.update({
        where: { id: row.id },
        data: {
          status: 'COMPLETED',
          processedAt: new Date(),
          processedByUserId: adminUserId,
        },
      });
    });

    return this.prisma.client.walletPayoutRequest.findUnique({
      where: { id: row.id },
    });
  }

  async bulkProcess(referenceIds: string[], adminUserId: string) {
    const results: Array<{
      referenceId: string;
      ok: boolean;
      error?: string;
    }> = [];
    for (const referenceId of referenceIds) {
      try {
        await this.process(referenceId, adminUserId);
        results.push({ referenceId, ok: true });
      } catch (e) {
        const msg = e instanceof Error ? e.message : 'Unknown error';
        results.push({ referenceId, ok: false, error: msg });
      }
    }
    return { results };
  }

  async listForUser(userId: string, limit: number, offset: number) {
    const [data, total] = await Promise.all([
      this.prisma.client.walletPayoutRequest.findMany({
        where: { userId },
        orderBy: { createdAt: 'desc' },
        take: limit,
        skip: offset,
      }),
      this.prisma.client.walletPayoutRequest.count({ where: { userId } }),
    ]);
    return { data, total };
  }

  async listAdmin(limit: number, offset: number) {
    const [data, total] = await Promise.all([
      this.prisma.client.walletPayoutRequest.findMany({
        orderBy: { createdAt: 'desc' },
        take: limit,
        skip: offset,
      }),
      this.prisma.client.walletPayoutRequest.count(),
    ]);
    return { data, total };
  }
}
