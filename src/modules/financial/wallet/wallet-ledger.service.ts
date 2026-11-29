import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  Prisma,
  WalletLedgerEntryStatus,
  WalletLedgerTransactionType,
} from '../../../../prisma/generated/client';
import { PrismaService } from '../../../prisma/prisma.service';
import { money } from '../common/money.util';
import { ledgerDeltasForType } from '../common/signed-amount.util';
import { makeReferenceId } from '../common/reference-id.util';

export type LedgerPostInput = {
  walletId: string;
  currencyCode: string;
  type: WalletLedgerTransactionType;
  sourceType: string;
  /** Magnitude (positive); direction comes from `type`. */
  amount: Prisma.Decimal;
  isLocked?: boolean;
  description?: string | null;
  relatedEntityType?: string | null;
  relatedEntityId?: string | null;
  externalTransactionId?: string | null;
  paymentTransactionId?: string | null;
  parentLedgerEntryId?: string | null;
  metadata?: Prisma.InputJsonValue;
  status?: WalletLedgerEntryStatus;
};

@Injectable()
export class WalletLedgerService {
  constructor(private readonly prisma: PrismaService) {}

  private client(tx?: Prisma.TransactionClient) {
    return tx ?? this.prisma.client;
  }

  async ensureBalanceRow(
    tx: Prisma.TransactionClient | undefined,
    walletId: string,
    currencyCode: string,
  ) {
    const db = this.client(tx);
    const existing = await db.walletBalance.findUnique({
      where: {
        walletId_currencyCode: { walletId, currencyCode },
      },
    });
    if (existing) return existing;
    return db.walletBalance.create({
      data: {
        walletId,
        currencyCode,
        available: 0,
        locked: 0,
        totalEarned: 0,
        totalWithdrawn: 0,
      },
    });
  }

  /**
   * Posts a ledger entry and mutates {@link WalletBalance} within the same transaction client.
   */
  async postEntry(
    tx: Prisma.TransactionClient,
    input: LedgerPostInput,
    allowNegativeBalance: boolean,
  ) {
    const balance = await this.ensureBalanceRow(
      tx,
      input.walletId,
      input.currencyCode,
    );
    const amountForDeltas =
      input.type === 'ADJUSTMENT' || input.type === 'REVERSAL'
        ? input.amount
        : input.amount.abs();
    const { availableDelta, lockedDelta } = ledgerDeltasForType(
      input.type,
      amountForDeltas,
      { isLocked: input.isLocked },
    );

    const availBefore = balance.available;
    const lockedBefore = balance.locked;
    const availAfter = availBefore.add(availableDelta);
    const lockedAfter = lockedBefore.add(lockedDelta);

    if (!allowNegativeBalance && availAfter.lt(0)) {
      throw new BadRequestException('Insufficient wallet balance');
    }
    if (lockedAfter.lt(0)) {
      throw new BadRequestException('Insufficient locked wallet balance');
    }

    const storedAmount =
      input.type === 'ADJUSTMENT' || input.type === 'REVERSAL'
        ? input.amount
        : input.amount.abs();

    const entry = await tx.walletLedgerEntry.create({
      data: {
        referenceId: makeReferenceId('LED'),
        walletId: input.walletId,
        currencyCode: input.currencyCode,
        type: input.type,
        sourceType: input.sourceType,
        amount: storedAmount,
        availableBefore: availBefore,
        availableAfter: availAfter,
        lockedBefore,
        lockedAfter,
        status: input.status ?? 'POSTED',
        isLocked: input.isLocked ?? false,
        description: input.description ?? undefined,
        relatedEntityType: input.relatedEntityType ?? undefined,
        relatedEntityId: input.relatedEntityId ?? undefined,
        externalTransactionId: input.externalTransactionId ?? undefined,
        paymentTransactionId: input.paymentTransactionId ?? undefined,
        parentLedgerEntryId: input.parentLedgerEntryId ?? undefined,
        metadata: input.metadata ?? undefined,
      },
    });

    const totalEarnedDelta = input.type === 'EARNING' ? storedAmount : money(0);
    const totalWithdrawnDelta =
      input.type === 'WITHDRAWAL' || input.type === 'PAYOUT'
        ? storedAmount
        : money(0);

    await tx.walletBalance.update({
      where: { id: balance.id },
      data: {
        available: availAfter,
        locked: lockedAfter,
        totalEarned: balance.totalEarned.add(totalEarnedDelta),
        totalWithdrawn: balance.totalWithdrawn.add(totalWithdrawnDelta),
      },
    });

    return entry;
  }

  async listForWallet(
    walletId: string,
    opts: { limit: number; offset: number },
  ) {
    const [data, total] = await Promise.all([
      this.prisma.client.walletLedgerEntry.findMany({
        where: { walletId },
        orderBy: { createdAt: 'desc' },
        take: opts.limit,
        skip: opts.offset,
      }),
      this.prisma.client.walletLedgerEntry.count({ where: { walletId } }),
    ]);
    return { data, total };
  }

  async getLedgerEntryOrThrow(id: string) {
    const row = await this.prisma.client.walletLedgerEntry.findUnique({
      where: { id },
    });
    if (!row) throw new NotFoundException('Ledger entry not found');
    return row;
  }
}
