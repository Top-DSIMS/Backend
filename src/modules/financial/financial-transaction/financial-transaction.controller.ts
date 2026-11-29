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
import { AuthUser } from '../../../common/decorators/auth-user.decorator';
import type { AuthSession } from '../../../auth/auth.service';
import { PaginationDto } from '../../../common/dto/pagination.dto';
import { CreateCheckoutSessionDto } from './dto/create-checkout-session.dto';
import { FinancialTransactionService } from './financial-transaction.service';

@ApiTags('Financial — Transactions')
@ApiBearerAuth('access-token')
@ApiStandardAuthResponses()
@UseGuards(PermissionGuard)
@Controller('financial/transactions')
export class FinancialTransactionController {
  constructor(private readonly tx: FinancialTransactionService) {}

  @Post('checkout-sessions')
  @ApiOperation({ summary: 'Create Chapa/Stripe checkout for OPEN invoice' })
  @RequirePermission({ resource: 'transaction:own', action: 'create' })
  checkout(
    @AuthUser() user: AuthSession['user'],
    @Body() dto: CreateCheckoutSessionDto,
  ) {
    return this.tx.createInvoiceCheckoutSession({
      userId: user.id,
      userEmail: user.email,
      invoiceReferenceId: dto.invoiceReferenceId,
      returnUrl: dto.returnUrl,
    });
  }

  @Get()
  @ApiOperation({ summary: 'List my payment transactions' })
  @RequirePermission({ resource: 'transaction:own', action: 'list' })
  list(@AuthUser() user: AuthSession['user'], @Query() q: PaginationDto) {
    return this.tx.listForUser(user.id, q.limit ?? 20, q.offset ?? 0);
  }

  @Get(':referenceId')
  @ApiOperation({ summary: 'Transaction details' })
  @RequirePermission({ resource: 'transaction:own', action: 'read' })
  one(
    @AuthUser() user: AuthSession['user'],
    @Param('referenceId') referenceId: string,
  ) {
    return this.tx.getByReferenceForUser(referenceId, user.id);
  }
}
