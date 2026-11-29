import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { RequirePermission } from '../../../common/decorators/require-permission.decorator';
import { PermissionGuard } from '../../../common/guards/permission.guard';
import { ApiStandardAuthResponses } from '../../../common/swagger/standard-api-responses.decorator';
import { AuthUser } from '../../../common/decorators/auth-user.decorator';
import type { AuthSession } from '../../../auth/auth.service';
import { CreatePayoutBankAccountDto } from './dto/create-payout-bank-account.dto';
import { PayoutBankAccountService } from './payout-bank-account.service';

@ApiTags('Financial — Payout bank accounts')
@ApiBearerAuth('access-token')
@ApiStandardAuthResponses()
@UseGuards(PermissionGuard)
@Controller('financial/payout-bank-accounts')
export class PayoutBankAccountController {
  constructor(private readonly banks: PayoutBankAccountService) {}

  @Post()
  @ApiOperation({ summary: 'Add bank account' })
  @RequirePermission({ resource: 'payout-bank:own', action: 'create' })
  create(
    @AuthUser() user: AuthSession['user'],
    @Body() dto: CreatePayoutBankAccountDto,
  ) {
    return this.banks.create({ userId: user.id, ...dto });
  }

  @Get()
  @ApiOperation({ summary: 'List my bank accounts' })
  @RequirePermission({ resource: 'payout-bank:own', action: 'list' })
  list(@AuthUser() user: AuthSession['user']) {
    return this.banks.listForUser(user.id);
  }

  @Patch(':referenceId/default')
  @ApiOperation({ summary: 'Set default payout bank account' })
  @RequirePermission({ resource: 'payout-bank:own', action: 'update' })
  setDefault(
    @AuthUser() user: AuthSession['user'],
    @Param('referenceId') referenceId: string,
  ) {
    return this.banks.setDefaultForUser(user.id, referenceId);
  }

  @Delete(':referenceId')
  @ApiOperation({ summary: 'Deactivate bank account' })
  @RequirePermission({ resource: 'payout-bank:own', action: 'delete' })
  remove(
    @AuthUser() user: AuthSession['user'],
    @Param('referenceId') referenceId: string,
  ) {
    return this.banks.deactivateForUser(user.id, referenceId);
  }
}
