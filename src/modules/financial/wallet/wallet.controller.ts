import { Controller, Get, Param, Query, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
} from '@nestjs/swagger';
import { MyWalletResponseDto } from '../dto/swagger/financial-wallet-currency.swagger.dto';
import { RequirePermission } from '../../../common/decorators/require-permission.decorator';
import { PermissionGuard } from '../../../common/guards/permission.guard';
import { ApiStandardAuthResponses } from '../../../common/swagger/standard-api-responses.decorator';
import { AuthUser } from '../../../common/decorators/auth-user.decorator';
import type { AuthSession } from '../../../auth/auth.service';
import { PaginationDto } from '../../../common/dto/pagination.dto';
import { WalletService } from './wallet.service';
import { WalletLedgerService } from './wallet-ledger.service';

@ApiTags('Financial — Wallet (self)')
@ApiBearerAuth('access-token')
@ApiStandardAuthResponses()
@UseGuards(PermissionGuard)
@Controller('financial/wallet')
export class WalletController {
  constructor(
    private readonly wallets: WalletService,
    private readonly ledger: WalletLedgerService,
  ) {}

  @Get('me')
  @ApiOperation({ summary: 'My wallet with balances' })
  @ApiOkResponse({
    description: 'Wallet and per-currency balances',
    type: MyWalletResponseDto,
  })
  @RequirePermission({ resource: 'wallet:own', action: 'read' })
  async myWallet(@AuthUser() user: AuthSession['user']) {
    const wallet = await this.wallets.getOrCreateUserWallet(user.id);
    const balances = await this.wallets.listBalances(wallet.id);
    return { wallet, balances };
  }

  @Get('me/transactions')
  @ApiOperation({ summary: 'My wallet ledger entries' })
  @ApiOkResponse({ description: 'Paginated ledger entries' })
  @RequirePermission({ resource: 'wallet:own', action: 'list' })
  async myTransactions(
    @AuthUser() user: AuthSession['user'],
    @Query() q: PaginationDto,
  ) {
    const wallet = await this.wallets.getOrCreateUserWallet(user.id);
    return this.ledger.listForWallet(wallet.id, {
      limit: q.limit ?? 20,
      offset: q.offset ?? 0,
    });
  }

  @Get('by-reference/:referenceId')
  @ApiOperation({ summary: 'Wallet by reference (owner only)' })
  @ApiParam({
    name: 'referenceId',
    description: 'Wallet reference id (e.g. WAL-...)',
  })
  @ApiOkResponse({ description: 'Wallet record for current user' })
  @RequirePermission({ resource: 'wallet:own', action: 'read' })
  async byRef(
    @AuthUser() user: AuthSession['user'],
    @Param('referenceId') referenceId: string,
  ) {
    return this.wallets.getWalletByReferenceForUser(referenceId, user.id);
  }
}
