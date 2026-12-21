import { Body, Controller, Get, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { AuthSession } from '../../../auth/auth.service';
import { AuthUser } from '../../../common/decorators/auth-user.decorator';
import { RequirePermission } from '../../../common/decorators/require-permission.decorator';
import { PermissionGuard } from '../../../common/guards/permission.guard';
import { Audit } from '../../../common/interceptors/audit-log.interceptor';
import { ApiStandardAuthResponses } from '../../../common/swagger/standard-api-responses.decorator';
import { CreateReferralDto } from './dto/create-referral.dto';
import { ReferralService } from './referral.service';

@ApiTags('Referrals')
@ApiBearerAuth('access-token')
@ApiStandardAuthResponses()
@UseGuards(PermissionGuard)
@Controller('referrals')
export class ReferralController {
  constructor(private readonly referrals: ReferralService) {}

  @Post()
  @Audit('CREATE')
  @ApiOperation({ summary: 'Create a student referral invitation code' })
  @RequirePermission({ resource: 'enrollment:referrals', action: 'create' })
  create(
    @AuthUser() user: AuthSession['user'],
    @Body() dto: CreateReferralDto,
  ) {
    return this.referrals.create(user.id, dto);
  }

  @Get()
  @ApiOperation({ summary: 'List my referral invitations' })
  @RequirePermission({ resource: 'enrollment:referrals', action: 'list' })
  listMine(@AuthUser() user: AuthSession['user']) {
    return this.referrals.listMine(user.id);
  }
}
