import {
  BadRequestException,
  Controller,
  Get,
  Param,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { RequirePermission } from '../../../common/decorators/require-permission.decorator';
import { PermissionGuard } from '../../../common/guards/permission.guard';
import { ApiStandardAuthResponses } from '../../../common/swagger/standard-api-responses.decorator';
import { AuthUser } from '../../../common/decorators/auth-user.decorator';
import type { AuthSession } from '../../../auth/auth.service';
import { WalletRateLimitService } from './wallet-rate-limit.service';

const REQUEST_TYPES = ['TOPUP', 'PAYOUT', 'EXPORT', 'SHARE', 'OTHER'] as const;

type WalletRequestTypeParam = (typeof REQUEST_TYPES)[number];

function parseRequestType(param: string): WalletRequestTypeParam {
  const u = param.toUpperCase();
  if (!REQUEST_TYPES.includes(u as WalletRequestTypeParam)) {
    throw new BadRequestException(
      `requestType must be one of: ${REQUEST_TYPES.join(', ')}`,
    );
  }
  return u as WalletRequestTypeParam;
}

@ApiTags('Financial — Wallet rate limit')
@ApiBearerAuth('access-token')
@ApiStandardAuthResponses()
@UseGuards(PermissionGuard)
@Controller('financial/wallet-rate-limit')
export class WalletRateLimitController {
  constructor(private readonly rateLimit: WalletRateLimitService) {}

  @Get('me/:requestType')
  @ApiOperation({
    summary: 'Rate-limit usage in the current sliding window',
    description:
      'Counts match enforcement: all `wallet_request_history` rows for this user/type in the window.',
  })
  @RequirePermission({ resource: 'wallet:own', action: 'read' })
  stats(
    @AuthUser() user: AuthSession['user'],
    @Param('requestType') requestType: string,
  ) {
    const rt = parseRequestType(requestType);
    return this.rateLimit.getStatsForUser(user.id, rt);
  }
}
