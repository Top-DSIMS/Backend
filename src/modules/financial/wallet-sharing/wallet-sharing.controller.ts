import { Body, Controller, Get, Param, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { RequirePermission } from '../../../common/decorators/require-permission.decorator';
import { PermissionGuard } from '../../../common/guards/permission.guard';
import { ApiStandardAuthResponses } from '../../../common/swagger/standard-api-responses.decorator';
import { AuthUser } from '../../../common/decorators/auth-user.decorator';
import type { AuthSession } from '../../../auth/auth.service';
import { CreateWalletSharingDto } from './dto/create-wallet-sharing.dto';
import { WalletSharingService } from './wallet-sharing.service';

@ApiTags('Financial — Wallet sharing')
@ApiBearerAuth('access-token')
@ApiStandardAuthResponses()
@UseGuards(PermissionGuard)
@Controller('financial/wallet-sharing')
export class WalletSharingController {
  constructor(private readonly sharing: WalletSharingService) {}

  @Post()
  @ApiOperation({ summary: 'Invite user to shared wallet' })
  @RequirePermission({ resource: 'wallet-sharing:own', action: 'share' })
  create(
    @AuthUser() user: AuthSession['user'],
    @Body() dto: CreateWalletSharingDto,
  ) {
    return this.sharing.createShare({
      ownerUserId: user.id,
      sharedWithUserId: dto.sharedWithUserId,
      walletReferenceId: dto.walletReferenceId,
      permission: dto.permission,
      message: dto.message,
    });
  }

  @Post(':referenceId/accept')
  @ApiOperation({ summary: 'Accept share' })
  @RequirePermission({ resource: 'wallet-sharing:own', action: 'update' })
  accept(
    @AuthUser() user: AuthSession['user'],
    @Param('referenceId') referenceId: string,
  ) {
    return this.sharing.accept(referenceId, user.id);
  }

  @Post(':referenceId/revoke')
  @ApiOperation({ summary: 'Revoke share' })
  @RequirePermission({ resource: 'wallet-sharing:own', action: 'update' })
  revoke(
    @AuthUser() user: AuthSession['user'],
    @Param('referenceId') referenceId: string,
  ) {
    return this.sharing.revoke(referenceId, user.id);
  }

  @Get('shared-with-me')
  @ApiOperation({ summary: 'List shares accepted for me' })
  @RequirePermission({ resource: 'wallet-sharing:own', action: 'list' })
  shared(@AuthUser() user: AuthSession['user']) {
    return this.sharing.listSharedWithMe(user.id);
  }
}
