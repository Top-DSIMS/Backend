import { BadRequestException } from '@nestjs/common';
import { Prisma } from '@generated-client';
import { PrismaService } from '@/prisma/prisma.service';
import { FinancialSettingsService } from '@/modules/financial/financial-settings/financial-settings.service';
import { WalletService } from '@/modules/financial/wallet/wallet.service';
import { WalletLedgerService } from '@/modules/financial/wallet/wallet-ledger.service';
import { PayoutService } from '@/modules/financial/payout/payout.service';

describe('PayoutService', () => {
  const settingsGet = jest.fn();
  const walletsGetOrCreate = jest.fn();
  const walletBalanceFindUnique = jest.fn();
  const walletPayoutRequestCount = jest.fn();
  const walletPayoutRequestCreate = jest.fn();

  const buildService = () => {
    const prisma = {
      client: {
        walletBalance: { findUnique: walletBalanceFindUnique },
        walletPayoutRequest: {
          count: walletPayoutRequestCount,
          create: walletPayoutRequestCreate,
        },
      },
    } as unknown as PrismaService;
    const wallets = {
      getOrCreateUserWallet: walletsGetOrCreate,
    } as unknown as WalletService;
    const settings = {
      get: settingsGet,
    } as unknown as FinancialSettingsService;
    const ledger = {} as unknown as WalletLedgerService;
    return new PayoutService(prisma, wallets, settings, ledger);
  };

  beforeEach(() => {
    jest.clearAllMocks();
    settingsGet.mockResolvedValue({
      payoutEnabled: true,
      maxPendingPayouts: 3,
      payoutRequiresApproval: false,
    });
    walletsGetOrCreate.mockResolvedValue({ id: 'wallet-1' });
    walletPayoutRequestCount.mockResolvedValue(0);
    walletPayoutRequestCreate.mockResolvedValue({ id: 'payout-1' });
  });

  it('createRequest throws when balance row missing', async () => {
    walletBalanceFindUnique.mockResolvedValue(null);
    const service = buildService();

    await expect(
      service.createRequest({
        userId: 'u1',
        amount: '10',
        currencyCode: 'USD',
      }),
    ).rejects.toThrow(BadRequestException);

    expect(walletPayoutRequestCreate).not.toHaveBeenCalled();
  });

  it('createRequest throws when available less than requested amount', async () => {
    walletBalanceFindUnique.mockResolvedValue({
      available: new Prisma.Decimal('4'),
    });
    const service = buildService();

    await expect(
      service.createRequest({
        userId: 'u1',
        amount: '10',
        currencyCode: 'usd',
      }),
    ).rejects.toThrow(/Insufficient balance/);

    expect(walletPayoutRequestCreate).not.toHaveBeenCalled();
  });

  it('createRequest throws when pending payout cap reached', async () => {
    walletBalanceFindUnique.mockResolvedValue({
      available: new Prisma.Decimal('1000'),
    });
    walletPayoutRequestCount.mockResolvedValue(3);
    const service = buildService();

    await expect(
      service.createRequest({
        userId: 'u1',
        amount: '1',
        currencyCode: 'USD',
      }),
    ).rejects.toThrow(/Too many pending payouts/);

    expect(walletPayoutRequestCreate).not.toHaveBeenCalled();
  });

  it('createRequest creates payout when balance sufficient', async () => {
    walletBalanceFindUnique.mockResolvedValue({
      available: new Prisma.Decimal('50'),
    });
    const service = buildService();

    await service.createRequest({
      userId: 'u1',
      amount: '10',
      currencyCode: 'USD',
    });

    expect(walletPayoutRequestCreate).toHaveBeenCalled();
  });
});
