import { Controller, Get, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { RequirePermission } from '../../../common/decorators/require-permission.decorator';
import { PermissionGuard } from '../../../common/guards/permission.guard';
import { ApiStandardAuthResponses } from '../../../common/swagger/standard-api-responses.decorator';
import { AuthUser } from '../../../common/decorators/auth-user.decorator';
import type { AuthSession } from '../../../auth/auth.service';
import { WalletExportService } from './wallet-export.service';

@ApiTags('Financial — Wallet export')
@ApiBearerAuth('access-token')
@ApiStandardAuthResponses()
@UseGuards(PermissionGuard)
@Controller('financial/wallet-export')
export class WalletExportController {
  constructor(private readonly exp: WalletExportService) {}

  @Get('me')
  @ApiOperation({ summary: 'Export my wallet as JSON' })
  @RequirePermission({ resource: 'wallet-export:own', action: 'export' })
  export(@AuthUser() user: AuthSession['user']) {
    return this.exp.exportUserWalletJson(user.id);
  }
}
