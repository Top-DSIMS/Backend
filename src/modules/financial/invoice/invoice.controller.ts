import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
} from '@nestjs/swagger';
import { RequirePermission } from '../../../common/decorators/require-permission.decorator';
import { PermissionGuard } from '../../../common/guards/permission.guard';
import { ApiStandardAuthResponses } from '../../../common/swagger/standard-api-responses.decorator';
import { AuthUser } from '../../../common/decorators/auth-user.decorator';
import type { AuthSession } from '../../../auth/auth.service';
import { PaginationDto } from '../../../common/dto/pagination.dto';
import { AddInvoiceChargeLineDto } from './dto/add-invoice-charge-line.dto';
import { CreateInvoiceDto } from './dto/create-invoice.dto';
import { InvoiceService } from './invoice.service';

@ApiTags('Financial — Invoices')
@ApiBearerAuth('access-token')
@ApiStandardAuthResponses()
@UseGuards(PermissionGuard)
@Controller('financial/invoices')
export class InvoiceController {
  constructor(private readonly invoices: InvoiceService) {}

  @Post()
  @ApiOperation({ summary: 'Create draft invoice' })
  @ApiOkResponse({ description: 'Draft invoice created' })
  @RequirePermission({ resource: 'invoice:own', action: 'create' })
  create(@AuthUser() user: AuthSession['user'], @Body() dto: CreateInvoiceDto) {
    return this.invoices.createDraft({
      userId: user.id,
      currencyCode: dto.currencyCode,
      relatedEntityType: dto.relatedEntityType,
      relatedEntityId: dto.relatedEntityId,
    });
  }

  @Post(':id/lines')
  @ApiOperation({ summary: 'Add charge line to draft invoice' })
  @ApiParam({ name: 'id', description: 'Invoice UUID' })
  @ApiOkResponse({ description: 'Invoice with new line' })
  @RequirePermission({ resource: 'invoice:own', action: 'update' })
  addLine(
    @AuthUser() user: AuthSession['user'],
    @Param('id') id: string,
    @Body() dto: AddInvoiceChargeLineDto,
  ) {
    return this.invoices.addChargeItem({
      invoiceId: id,
      userId: user.id,
      description: dto.description,
      quantity: dto.quantity,
      unitAmount: dto.unitAmount,
      type: dto.type,
    });
  }

  @Post(':id/issue')
  @ApiOperation({ summary: 'Finalize totals and set invoice OPEN' })
  @ApiParam({ name: 'id', description: 'Invoice UUID' })
  @ApiOkResponse({ description: 'Issued invoice' })
  @RequirePermission({ resource: 'invoice:own', action: 'update' })
  issue(@AuthUser() user: AuthSession['user'], @Param('id') id: string) {
    return this.invoices.issueOpen(id, user.id);
  }

  @Post(':id/void')
  @ApiOperation({ summary: 'Void draft/open invoice' })
  @ApiParam({ name: 'id', description: 'Invoice UUID' })
  @ApiOkResponse({ description: 'Voided invoice' })
  @RequirePermission({ resource: 'invoice:own', action: 'update' })
  void(@AuthUser() user: AuthSession['user'], @Param('id') id: string) {
    return this.invoices.voidInvoice(id, user.id);
  }

  @Get()
  @ApiOperation({ summary: 'List my invoices' })
  @ApiOkResponse({ description: 'Paginated invoices' })
  @RequirePermission({ resource: 'invoice:own', action: 'list' })
  list(@AuthUser() user: AuthSession['user'], @Query() q: PaginationDto) {
    return this.invoices.listForUser(user.id, q.limit ?? 20, q.offset ?? 0);
  }

  @Get(':referenceId')
  @ApiOperation({ summary: 'Get invoice by reference' })
  @ApiParam({ name: 'referenceId', description: 'Invoice reference id' })
  @ApiOkResponse({ description: 'Invoice detail' })
  @RequirePermission({ resource: 'invoice:own', action: 'read' })
  one(
    @AuthUser() user: AuthSession['user'],
    @Param('referenceId') referenceId: string,
  ) {
    return this.invoices.getForUser(referenceId, user.id);
  }
}
