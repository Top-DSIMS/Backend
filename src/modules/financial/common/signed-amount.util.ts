import {
  Prisma,
  WalletLedgerTransactionType,
} from '../../../../prisma/generated/client';
import { money, type Decimal } from './money.util';

export type BalanceDeltas = {
  availableDelta: Decimal;
  lockedDelta: Decimal;
};

/**
 * Maps a ledger entry type to balance deltas (before applying sign from business amount).
 */
export function ledgerDeltasForType(
  type: WalletLedgerTransactionType,
  amount: Prisma.Decimal,
  opts: { isLocked?: boolean } = {},
): BalanceDeltas {
  const isLocked = opts.isLocked ?? false;
  if (type === 'ADJUSTMENT' || type === 'REVERSAL') {
    return { availableDelta: amount, lockedDelta: money(0) };
  }
  const abs = amount.abs();
  switch (type) {
    case 'TOPUP':
    case 'TRANSFER_IN':
    case 'REFUND':
      return { availableDelta: abs, lockedDelta: money(0) };
    case 'WITHDRAWAL':
    case 'PURCHASE':
    case 'PAYOUT':
    case 'TRANSFER_OUT':
    case 'FEE':
    case 'VAT':
      return { availableDelta: abs.neg(), lockedDelta: money(0) };
    case 'EARNING':
      if (isLocked) {
        return { availableDelta: money(0), lockedDelta: abs };
      }
      return { availableDelta: abs, lockedDelta: money(0) };
    case 'LOCK':
      return { availableDelta: abs.neg(), lockedDelta: abs };
    case 'UNLOCK':
      return { availableDelta: abs, lockedDelta: abs.neg() };
    default:
      return { availableDelta: amount, lockedDelta: money(0) };
  }
}
