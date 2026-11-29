import { Controller, Get, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { RequirePermission } from '../../../common/decorators/require-permission.decorator';
import { PermissionGuard } from '../../../common/guards/permission.guard';
import { ApiStandardAuthResponses } from '../../../common/swagger/standard-api-responses.decorator';
import { WalletService } from '../wallet/wallet.service';

@ApiTags('Financial — Platform wallet')
@ApiBearerAuth('access-token')
@ApiStandardAuthResponses()
@UseGuards(PermissionGuard)
@Controller('admin/financial/platform-wallet')
export class AdminPlatformWalletController {
  constructor(private readonly wallets: WalletService) {}

  @Get()
  @ApiOperation({ summary: 'Get platform wallet and balances' })
  @RequirePermission({ resource: 'wallet:platform', action: 'read' })
  async get() {
    const w = await this.wallets.getOrCreatePlatformWallet();
    const balances = await this.wallets.listBalances(w.id);
    return { wallet: w, balances };
  }
}
