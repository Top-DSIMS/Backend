import { Module } from '@nestjs/common';
import { PrismaModule } from '../../prisma/prisma.module';
import { PermissionModule } from '../permission/permission.module';
import { AdminPlatformWalletController } from './platform/admin-platform-wallet.controller';
import { AdminWalletController } from './wallet/admin-wallet.controller';
import { WalletController } from './wallet/wallet.controller';
import { WalletLedgerService } from './wallet/wallet-ledger.service';
import { WalletService } from './wallet/wallet.service';
import { AdminWalletExportController } from './wallet-export/admin-wallet-export.controller';
import { WalletExportController } from './wallet-export/wallet-export.controller';
import { WalletExportService } from './wallet-export/wallet-export.service';
import { WalletNotificationController } from './wallet-notification/wallet-notification.controller';
import { WalletNotificationService } from './wallet-notification/wallet-notification.service';
import { WalletRateLimitController } from './rate-limit/wallet-rate-limit.controller';
import { WalletRateLimitService } from './rate-limit/wallet-rate-limit.service';
import { WalletSharingController } from './wallet-sharing/wallet-sharing.controller';
import { WalletSharingService } from './wallet-sharing/wallet-sharing.service';
import { FinancialCatalogModule } from './financial-catalog.module';

@Module({
  imports: [PrismaModule, PermissionModule, FinancialCatalogModule],
  controllers: [
    AdminPlatformWalletController,
    AdminWalletController,
    AdminWalletExportController,
    WalletController,
    WalletExportController,
    WalletNotificationController,
    WalletRateLimitController,
    WalletSharingController,
  ],
  providers: [
    WalletExportService,
    WalletLedgerService,
    WalletNotificationService,
    WalletRateLimitService,
    WalletService,
    WalletSharingService,
  ],
  exports: [
    WalletExportService,
    WalletLedgerService,
    WalletNotificationService,
    WalletRateLimitService,
    WalletService,
    WalletSharingService,
  ],
})
export class FinancialWalletsModule {}
