import {
  Controller,
  Get,
  Param,
  Query,
  StreamableFile,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { RequirePermission } from '../../../common/decorators/require-permission.decorator';
import { PermissionGuard } from '../../../common/guards/permission.guard';
import { ApiStandardAuthResponses } from '../../../common/swagger/standard-api-responses.decorator';
import { AuthUser } from '../../../common/decorators/auth-user.decorator';
import type { AuthSession } from '../../../auth/auth.service';
import { PaginationDto } from '../../../common/dto/pagination.dto';
import { ReceiptService } from './receipt.service';

@ApiTags('Financial — Receipts')
@ApiBearerAuth('access-token')
@ApiStandardAuthResponses()
@UseGuards(PermissionGuard)
@Controller('financial/receipts')
export class ReceiptController {
  constructor(private readonly receipts: ReceiptService) {}

  @Get()
  @ApiOperation({ summary: 'List my receipts' })
  @RequirePermission({ resource: 'receipt:own', action: 'list' })
  list(@AuthUser() user: AuthSession['user'], @Query() q: PaginationDto) {
    return this.receipts.listForUser(user.id, q.limit ?? 20, q.offset ?? 0);
  }

  @Get('ledger/:ledgerEntryId/pdf')
  @ApiOperation({ summary: 'Generate PDF receipt for ledger entry' })
  @RequirePermission({ resource: 'receipt:own', action: 'read' })
  pdf(
    @AuthUser() user: AuthSession['user'],
    @Param('ledgerEntryId') ledgerEntryId: string,
  ) {
    return this.receipts.generatePdfForLedgerEntry(ledgerEntryId, user.id);
  }

  @Get(':referenceId/download')
  @ApiOperation({ summary: 'Download PDF for receipt referenceId' })
  @RequirePermission({ resource: 'receipt:own', action: 'download' })
  async download(
    @AuthUser() user: AuthSession['user'],
    @Param('referenceId') referenceId: string,
  ) {
    const { fileName, pdf } = await this.receipts.downloadPdfByReceiptReference(
      referenceId,
      user.id,
    );
    return new StreamableFile(pdf, {
      type: 'application/pdf',
      disposition: `attachment; filename="${fileName.replace(/"/g, '')}"`,
    });
  }
}
