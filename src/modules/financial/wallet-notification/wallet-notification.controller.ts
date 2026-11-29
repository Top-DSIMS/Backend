import {
  Controller,
  Get,
  Param,
  Patch,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { RequirePermission } from '../../../common/decorators/require-permission.decorator';
import { PermissionGuard } from '../../../common/guards/permission.guard';
import { ApiStandardAuthResponses } from '../../../common/swagger/standard-api-responses.decorator';
import { AuthUser } from '../../../common/decorators/auth-user.decorator';
import type { AuthSession } from '../../../auth/auth.service';
import { PaginationDto } from '../../../common/dto/pagination.dto';
import { WalletService } from '../wallet/wallet.service';
import { WalletNotificationService } from './wallet-notification.service';

@ApiTags('Financial — Wallet notifications')
@ApiBearerAuth('access-token')
@ApiStandardAuthResponses()
@UseGuards(PermissionGuard)
@Controller('financial/wallet-notifications')
export class WalletNotificationController {
  constructor(
    private readonly notif: WalletNotificationService,
    private readonly wallets: WalletService,
  ) {}

  @Get()
  @ApiOperation({ summary: 'List notifications for my wallet' })
  @RequirePermission({ resource: 'wallet:own', action: 'list' })
  async list(@AuthUser() user: AuthSession['user'], @Query() q: PaginationDto) {
    const w = await this.wallets.getOrCreateUserWallet(user.id);
    return this.notif.listForWallet(
      w.id,
      user.id,
      q.limit ?? 20,
      q.offset ?? 0,
    );
  }

  @Patch(':id/read')
  @ApiOperation({ summary: 'Mark notification read' })
  @RequirePermission({ resource: 'wallet:own', action: 'update' })
  read(@AuthUser() user: AuthSession['user'], @Param('id') id: string) {
    return this.notif.markRead(id, user.id);
  }
}
