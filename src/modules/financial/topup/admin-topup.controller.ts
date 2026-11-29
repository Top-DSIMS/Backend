import { Controller, Get, Param, Post, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { RequirePermission } from '../../../common/decorators/require-permission.decorator';
import { PermissionGuard } from '../../../common/guards/permission.guard';
import { ApiStandardAuthResponses } from '../../../common/swagger/standard-api-responses.decorator';
import { PaginationDto } from '../../../common/dto/pagination.dto';
import { Audit } from '../../../common/interceptors/audit-log.interceptor';
import { TopUpService } from './topup.service';

@ApiTags('Financial — Top-up (admin)')
@ApiBearerAuth('access-token')
@ApiStandardAuthResponses()
@UseGuards(PermissionGuard)
@Controller('admin/financial/topups')
export class AdminTopUpController {
  constructor(private readonly topups: TopUpService) {}

  @Get()
  @ApiOperation({ summary: 'List top-up requests' })
  @RequirePermission({ resource: 'topup:admin', action: 'list' })
  list(@Query() q: PaginationDto) {
    return this.topups.listAdmin(q.limit ?? 20, q.offset ?? 0);
  }

  @Post(':referenceId/cancel')
  @Audit({ action: 'UPDATE', entityType: 'WalletTopUpRequest' })
  @ApiOperation({ summary: 'Cancel a pending or processing top-up' })
  @RequirePermission({ resource: 'topup:admin', action: 'update' })
  cancel(@Param('referenceId') referenceId: string) {
    return this.topups.cancelAdmin(referenceId);
  }
}
