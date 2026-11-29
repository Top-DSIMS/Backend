import { Body, Controller, Get, Param, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { RequirePermission } from '../../../common/decorators/require-permission.decorator';
import { PermissionGuard } from '../../../common/guards/permission.guard';
import { ApiStandardAuthResponses } from '../../../common/swagger/standard-api-responses.decorator';
import { Audit } from '../../../common/interceptors/audit-log.interceptor';
import { AuthUser } from '../../../common/decorators/auth-user.decorator';
import type { AuthSession } from '../../../auth/auth.service';
import { RejectPayoutBankAccountDto } from './dto/reject-payout-bank-account.dto';
import { PayoutBankAccountService } from './payout-bank-account.service';

@ApiTags('Financial — Payout bank (admin)')
@ApiBearerAuth('access-token')
@ApiStandardAuthResponses()
@UseGuards(PermissionGuard)
@Controller('admin/financial/payout-bank-accounts')
export class AdminPayoutBankAccountController {
  constructor(private readonly banks: PayoutBankAccountService) {}

  @Get('pending-verification')
  @ApiOperation({ summary: 'Pending bank accounts' })
  @RequirePermission({ resource: 'payout-bank:admin', action: 'list' })
  pending() {
    return this.banks.listPendingVerification();
  }

  @Post(':referenceId/verify')
  @Audit({ action: 'APPROVE', entityType: 'PayoutBankAccount' })
  @ApiOperation({ summary: 'Verify bank account' })
  @RequirePermission({ resource: 'payout-bank:admin', action: 'approve' })
  verify(
    @Param('referenceId') referenceId: string,
    @AuthUser() user: AuthSession['user'],
  ) {
    return this.banks.verifyAdmin(referenceId, user.id);
  }

  @Post(':referenceId/reject')
  @Audit({ action: 'REJECT', entityType: 'PayoutBankAccount' })
  @ApiOperation({ summary: 'Reject pending bank account verification' })
  @RequirePermission({ resource: 'payout-bank:admin', action: 'reject' })
  reject(
    @Param('referenceId') referenceId: string,
    @Body() dto: RejectPayoutBankAccountDto,
  ) {
    return this.banks.rejectAdmin(referenceId, dto.notes);
  }
}
