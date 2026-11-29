import { Controller, Get, Param, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { RequirePermission } from '../../../common/decorators/require-permission.decorator';
import { PermissionGuard } from '../../../common/guards/permission.guard';
import { ApiStandardAuthResponses } from '../../../common/swagger/standard-api-responses.decorator';
import { InvoiceService } from './invoice.service';

@ApiTags('Financial — Invoices (admin)')
@ApiBearerAuth('access-token')
@ApiStandardAuthResponses()
@UseGuards(PermissionGuard)
@Controller('admin/financial/invoices')
export class AdminInvoiceController {
  constructor(private readonly invoices: InvoiceService) {}

  @Get(':referenceId')
  @ApiOperation({ summary: 'Get invoice by reference (admin)' })
  @RequirePermission({ resource: 'invoice:admin', action: 'read' })
  one(@Param('referenceId') referenceId: string) {
    return this.invoices.getForAdmin(referenceId);
  }
}
