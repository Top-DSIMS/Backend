import { BadRequestException } from '@nestjs/common';
import { Prisma } from '@generated-client';
import { PrismaService } from '@/prisma/prisma.service';
import { WalletLedgerService } from '@/modules/financial/wallet/wallet-ledger.service';

function mkBalance(available: string, locked = '0') {
  return {
    id: 'bal-1',
    walletId: 'w-1',
    currencyCode: 'USD',
    available: new Prisma.Decimal(available),
    locked: new Prisma.Decimal(locked),
    totalEarned: new Prisma.Decimal(0),
    totalWithdrawn: new Prisma.Decimal(0),
  };
}

describe('WalletLedgerService', () => {
  it('postEntry rejects WITHDRAWAL when balance insufficient', async () => {
    const bal = mkBalance('5');
    const tx = {
      walletBalance: {
        findUnique: jest.fn().mockResolvedValue(bal),
        create: jest.fn(),
        update: jest.fn(),
      },
      walletLedgerEntry: { create: jest.fn() },
    };
    const prisma = { client: {} } as unknown as PrismaService;
    const service = new WalletLedgerService(prisma);

    await expect(
      service.postEntry(
        tx as never,
        {
          walletId: 'w-1',
          currencyCode: 'USD',
          type: 'WITHDRAWAL',
          sourceType: 'test',
          amount: new Prisma.Decimal('10'),
        },
        false,
      ),
    ).rejects.toThrow(BadRequestException);

    expect(tx.walletLedgerEntry.create).not.toHaveBeenCalled();
  });

  it('postEntry allows WITHDRAWAL when balance sufficient', async () => {
    const bal = mkBalance('100');
    const tx = {
      walletBalance: {
        findUnique: jest.fn().mockResolvedValue(bal),
        create: jest.fn(),
        update: jest.fn().mockResolvedValue({ ...bal }),
      },
      walletLedgerEntry: {
        create: jest.fn().mockResolvedValue({ id: 'led-1' }),
      },
    };
    const prisma = { client: {} } as unknown as PrismaService;
    const service = new WalletLedgerService(prisma);

    const entry = await service.postEntry(
      tx as never,
      {
        walletId: 'w-1',
        currencyCode: 'USD',
        type: 'WITHDRAWAL',
        sourceType: 'test',
        amount: new Prisma.Decimal('10'),
      },
      false,
    );

    expect(entry).toEqual(expect.objectContaining({ id: 'led-1' }));
    expect(tx.walletLedgerEntry.create).toHaveBeenCalled();
    expect(tx.walletBalance.update).toHaveBeenCalled();
  });
});
