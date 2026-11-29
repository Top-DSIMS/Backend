import { Controller, Get, Param, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { RequirePermission } from '../../../common/decorators/require-permission.decorator';
import { PermissionGuard } from '../../../common/guards/permission.guard';
import { ApiStandardAuthResponses } from '../../../common/swagger/standard-api-responses.decorator';
import { WalletExportService } from './wallet-export.service';

@ApiTags('Financial — Wallet export (admin)')
@ApiBearerAuth('access-token')
@ApiStandardAuthResponses()
@UseGuards(PermissionGuard)
@Controller('admin/financial/wallet-export')
export class AdminWalletExportController {
  constructor(private readonly exp: WalletExportService) {}

  @Get(':walletReferenceId')
  @ApiOperation({ summary: 'Export wallet JSON by wallet referenceId' })
  @RequirePermission({ resource: 'wallet-export:admin', action: 'export' })
  export(@Param('walletReferenceId') walletReferenceId: string) {
    return this.exp.exportWalletJsonByReference(walletReferenceId);
  }
}
