import { Body, Controller, Get, Param, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { RequirePermission } from '../../../common/decorators/require-permission.decorator';
import { PermissionGuard } from '../../../common/guards/permission.guard';
import { ApiStandardAuthResponses } from '../../../common/swagger/standard-api-responses.decorator';
import { AuthUser } from '../../../common/decorators/auth-user.decorator';
import type { AuthSession } from '../../../auth/auth.service';
import { CreateTopUpChapaDto } from './dto/create-topup-chapa.dto';
import { TopUpService } from './topup.service';

@ApiTags('Financial — Top-up')
@ApiBearerAuth('access-token')
@ApiStandardAuthResponses()
@UseGuards(PermissionGuard)
@Controller('financial/topups')
export class TopUpController {
  constructor(private readonly topups: TopUpService) {}

  @Post('chapa')
  @ApiOperation({ summary: 'Create Chapa top-up session' })
  @RequirePermission({ resource: 'topup:own', action: 'create' })
  chapa(
    @AuthUser() user: AuthSession['user'],
    @Body() dto: CreateTopUpChapaDto,
  ) {
    return this.topups.createTopUpChapa({
      userId: user.id,
      userEmail: user.email,
      amount: dto.amount,
      currencyCode: dto.currencyCode,
      returnUrl: dto.returnUrl,
    });
  }

  @Get(':referenceId/status')
  @ApiOperation({ summary: 'Top-up status' })
  @RequirePermission({ resource: 'topup:own', action: 'read' })
  status(
    @AuthUser() user: AuthSession['user'],
    @Param('referenceId') referenceId: string,
  ) {
    return this.topups.status(referenceId, user.id);
  }
}
