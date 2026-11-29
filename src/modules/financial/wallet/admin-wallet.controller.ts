import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { AdminWalletListResponseDto } from '../dto/swagger/financial-wallet-currency.swagger.dto';
import { RequirePermission } from '../../../common/decorators/require-permission.decorator';
import { PermissionGuard } from '../../../common/guards/permission.guard';
import { ApiStandardAuthResponses } from '../../../common/swagger/standard-api-responses.decorator';
import { Audit } from '../../../common/interceptors/audit-log.interceptor';
import { AuthUser } from '../../../common/decorators/auth-user.decorator';
import type { AuthSession } from '../../../auth/auth.service';
import { PaginationDto } from '../../../common/dto/pagination.dto';
import { WalletService } from './wallet.service';
import { WalletLedgerService } from './wallet-ledger.service';
import { AdjustWalletBalanceDto } from './dto/adjust-wallet-balance.dto';
import { ListWalletsQueryDto } from './dto/list-wallets-query.dto';
import { LockWalletDto } from './dto/lock-wallet.dto';

@ApiTags('Financial — Wallet (admin)')
@ApiBearerAuth('access-token')
@ApiStandardAuthResponses()
@UseGuards(PermissionGuard)
@Controller('admin/financial/wallets')
export class AdminWalletController {
  constructor(
    private readonly wallets: WalletService,
    private readonly ledger: WalletLedgerService,
  ) {}

  @Get()
  @ApiOperation({
    summary: 'List user wallets',
    description:
      'Optional `search` matches user email or user referenceId (partial, case-insensitive).',
  })
  @ApiOkResponse({
    description: 'Paginated wallets with balances',
    type: AdminWalletListResponseDto,
  })
  @RequirePermission({ resource: 'wallet:users', action: 'list' })
  list(@Query() q: ListWalletsQueryDto) {
    return this.wallets.listWalletsForAdmin({
      limit: q.limit ?? 20,
      offset: q.offset ?? 0,
      search: q.search,
    });
  }

  @Get(':referenceId')
  @ApiOperation({ summary: 'Get wallet by reference' })
  @RequirePermission({ resource: 'wallet:users', action: 'read' })
  getOne(@Param('referenceId') referenceId: string) {
    return this.wallets.getWalletByReferenceForAdmin(referenceId);
  }

  @Get(':referenceId/transactions')
  @ApiOperation({ summary: 'List wallet ledger' })
  @RequirePermission({ resource: 'wallet:users', action: 'list' })
  async listTx(
    @Param('referenceId') referenceId: string,
    @Query() q: PaginationDto,
  ) {
    const w = await this.wallets.getWalletByReferenceForAdmin(referenceId);
    return this.ledger.listForWallet(w.id, {
      limit: q.limit ?? 20,
      offset: q.offset ?? 0,
    });
  }

  @Post(':referenceId/adjust-balance')
  @Audit({ action: 'UPDATE', entityType: 'WalletBalance' })
  @ApiOperation({ summary: 'Adjust wallet balance (signed delta)' })
  @RequirePermission({ resource: 'wallet:users', action: 'update' })
  adjust(
    @Param('referenceId') referenceId: string,
    @Body() dto: AdjustWalletBalanceDto,
    @AuthUser() user: AuthSession['user'],
  ) {
    return this.wallets.adminAdjustBalanceSigned({
      walletReferenceId: referenceId,
      currencyCode: dto.currencyCode,
      delta: dto.delta,
      description: dto.description,
      adminUserId: user.id,
    });
  }

  @Patch(':referenceId/lock')
  @Audit({ action: 'UPDATE', entityType: 'Wallet' })
  @ApiOperation({ summary: 'Lock or unlock wallet' })
  @RequirePermission({ resource: 'wallet:users', action: 'update' })
  lock(
    @Param('referenceId') referenceId: string,
    @Body() dto: LockWalletDto,
    @AuthUser() user: AuthSession['user'],
  ) {
    return this.wallets.adminSetLock({
      walletReferenceId: referenceId,
      locked: dto.locked,
      reason: dto.reason,
      adminUserId: user.id,
    });
  }
}
