import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { RequirePermission } from '../../../common/decorators/require-permission.decorator';
import { PermissionGuard } from '../../../common/guards/permission.guard';
import { ApiStandardAuthResponses } from '../../../common/swagger/standard-api-responses.decorator';
import { Audit } from '../../../common/interceptors/audit-log.interceptor';
import { AuthUser } from '../../../common/decorators/auth-user.decorator';
import type { AuthSession } from '../../../auth/auth.service';
import { PaginationDto } from '../../../common/dto/pagination.dto';
import { BulkProcessPayoutsDto } from './dto/bulk-process-payouts.dto';
import { RejectPayoutDto } from './dto/reject-payout.dto';
import { PayoutService } from './payout.service';

@ApiTags('Financial — Payouts (admin)')
@ApiBearerAuth('access-token')
@ApiStandardAuthResponses()
@UseGuards(PermissionGuard)
@Controller('admin/financial/payouts')
export class AdminPayoutController {
  constructor(private readonly payouts: PayoutService) {}

  @Get()
  @ApiOperation({ summary: 'List payout requests' })
  @RequirePermission({ resource: 'payout:admin', action: 'list' })
  list(@Query() q: PaginationDto) {
    return this.payouts.listAdmin(q.limit ?? 20, q.offset ?? 0);
  }

  @Post('bulk-process')
  @Audit({ action: 'UPDATE', entityType: 'WalletPayoutRequest' })
  @ApiOperation({
    summary: 'Process multiple approved payouts (best-effort per item)',
  })
  @RequirePermission({ resource: 'payout:admin', action: 'update' })
  bulkProcess(
    @Body() dto: BulkProcessPayoutsDto,
    @AuthUser() user: AuthSession['user'],
  ) {
    return this.payouts.bulkProcess(dto.referenceIds ?? [], user.id);
  }

  @Post(':referenceId/process')
  @Audit({ action: 'UPDATE', entityType: 'WalletPayoutRequest' })
  @ApiOperation({
    summary: 'Process approved payout (ledger debit + COMPLETED)',
  })
  @RequirePermission({ resource: 'payout:admin', action: 'update' })
  process(
    @Param('referenceId') referenceId: string,
    @AuthUser() user: AuthSession['user'],
  ) {
    return this.payouts.process(referenceId, user.id);
  }

  @Post(':referenceId/approve')
  @Audit({ action: 'APPROVE', entityType: 'WalletPayoutRequest' })
  @ApiOperation({ summary: 'Approve payout' })
  @RequirePermission({ resource: 'payout:admin', action: 'approve' })
  approve(
    @Param('referenceId') referenceId: string,
    @AuthUser() user: AuthSession['user'],
  ) {
    return this.payouts.approve(referenceId, user.id);
  }

  @Post(':referenceId/reject')
  @Audit({ action: 'REJECT', entityType: 'WalletPayoutRequest' })
  @ApiOperation({ summary: 'Reject payout' })
  @RequirePermission({ resource: 'payout:admin', action: 'reject' })
  reject(
    @Param('referenceId') referenceId: string,
    @AuthUser() user: AuthSession['user'],
    @Body() dto: RejectPayoutDto,
  ) {
    return this.payouts.reject(referenceId, user.id, dto.notes);
  }
}
