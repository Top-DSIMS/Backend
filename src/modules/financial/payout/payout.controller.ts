import { Body, Controller, Get, Post, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { RequirePermission } from '../../../common/decorators/require-permission.decorator';
import { PermissionGuard } from '../../../common/guards/permission.guard';
import { ApiStandardAuthResponses } from '../../../common/swagger/standard-api-responses.decorator';
import { AuthUser } from '../../../common/decorators/auth-user.decorator';
import type { AuthSession } from '../../../auth/auth.service';
import { PaginationDto } from '../../../common/dto/pagination.dto';
import { CreatePayoutRequestDto } from './dto/create-payout-request.dto';
import { PayoutService } from './payout.service';

@ApiTags('Financial — Payouts')
@ApiBearerAuth('access-token')
@ApiStandardAuthResponses()
@UseGuards(PermissionGuard)
@Controller('financial/payouts')
export class PayoutController {
  constructor(private readonly payouts: PayoutService) {}

  @Post()
  @ApiOperation({ summary: 'Create payout request' })
  @RequirePermission({ resource: 'payout:own', action: 'create' })
  create(
    @AuthUser() user: AuthSession['user'],
    @Body() dto: CreatePayoutRequestDto,
  ) {
    return this.payouts.createRequest({
      userId: user.id,
      amount: dto.amount,
      currencyCode: dto.currencyCode,
      bankAccountReferenceId: dto.bankAccountReferenceId,
      reason: dto.reason,
    });
  }

  @Get()
  @ApiOperation({ summary: 'List my payout requests' })
  @RequirePermission({ resource: 'payout:own', action: 'list' })
  list(@AuthUser() user: AuthSession['user'], @Query() q: PaginationDto) {
    return this.payouts.listForUser(user.id, q.limit ?? 20, q.offset ?? 0);
  }
}
