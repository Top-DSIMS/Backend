import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Query,
  StreamableFile,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { ApiStandardAuthResponses } from '../../../common/swagger/standard-api-responses.decorator';
import { AuthUser } from '../../../common/decorators/auth-user.decorator';
import { RequirePermission } from '../../../common/decorators/require-permission.decorator';
import { PermissionGuard } from '../../../common/guards/permission.guard';
import { Audit } from '../../../common/interceptors/audit-log.interceptor';
import type { AuthSession } from '../../../auth/auth.service';
import { SchoolFinanceService } from './school-finance.service';
import {
  CreateRefundDto,
  RecordManualPaymentDto,
} from './dto/school-finance.dto';

@ApiTags('Financial — School payments')
@ApiBearerAuth('access-token')
@ApiStandardAuthResponses()
@UseGuards(PermissionGuard)
@Controller('financial')
export class SchoolFinanceController {
  constructor(private readonly finance: SchoolFinanceService) {}

  @Post('payments/record')
  @Audit('PAYMENT')
  @ApiOperation({ summary: 'Record a cash, mobile money or bank payment' })
  @RequirePermission({ resource: 'invoice:admin', action: 'update' })
  record(
    @Body() dto: RecordManualPaymentDto,
    @AuthUser() user: AuthSession['user'],
  ) {
    return this.finance.recordManualPayment(dto, user.id);
  }

  @Get('payments/history')
  @ApiOperation({ summary: 'Authenticated student payment history' })
  @RequirePermission({ resource: 'invoice:own', action: 'list' })
  history(@AuthUser() user: AuthSession['user']) {
    return this.finance.paymentHistory(user.id);
  }

  @Get('payments/history/:userId')
  @ApiOperation({ summary: 'Student payment history for staff' })
  @RequirePermission({ resource: 'invoice:admin', action: 'list' })
  historyForUser(@Param('userId') userId: string) {
    return this.finance.paymentHistoryForUser(userId);
  }

  @Get('payments/:referenceId/receipt/pdf')
  @ApiOperation({ summary: 'Download payment receipt PDF' })
  @RequirePermission({ resource: 'invoice:own', action: 'read' })
  async receiptPdf(
    @Param('referenceId') referenceId: string,
    @AuthUser() user: AuthSession['user'],
  ) {
    const { fileName, pdf } = await this.finance.receiptPdf(
      referenceId,
      user.id,
    );
    return new StreamableFile(pdf, {
      type: 'application/pdf',
      disposition: `attachment; filename="${fileName}"`,
    });
  }

  @Get('admin/payments/:referenceId/receipt/pdf')
  @ApiOperation({ summary: 'Admin download payment receipt PDF' })
  @RequirePermission({ resource: 'invoice:admin', action: 'read' })
  async adminReceiptPdf(@Param('referenceId') referenceId: string) {
    const { fileName, pdf } = await this.finance.receiptPdf(referenceId);
    return new StreamableFile(pdf, {
      type: 'application/pdf',
      disposition: `attachment; filename="${fileName}"`,
    });
  }

  @Get('outstanding')
  @ApiOperation({ summary: 'Outstanding student balances' })
  @RequirePermission({ resource: 'invoice:admin', action: 'list' })
  outstanding(@Query('userId') userId?: string) {
    return this.finance.outstanding(userId);
  }

  @Get('outstanding/me')
  @ApiOperation({ summary: 'My outstanding balance' })
  @RequirePermission({ resource: 'invoice:own', action: 'read' })
  myOutstanding(@AuthUser() user: AuthSession['user']) {
    return this.finance.outstanding(user.id);
  }

  @Get('payments/status/me')
  @ApiOperation({
    summary: 'My payment status: Paid, Partially Paid or Unpaid',
  })
  @RequirePermission({ resource: 'invoice:own', action: 'read' })
  myPaymentStatus(@AuthUser() user: AuthSession['user']) {
    return this.finance.paymentStatusForUser(user.id);
  }

  @Get('payments/status/:userId')
  @ApiOperation({
    summary: 'Student payment status: Paid, Partially Paid or Unpaid',
  })
  @RequirePermission({ resource: 'invoice:admin', action: 'read' })
  paymentStatus(@Param('userId') userId: string) {
    return this.finance.paymentStatusForUser(userId);
  }

  @Post('reminders/payments')
  @ApiOperation({ summary: 'Send outstanding payment reminders' })
  @RequirePermission({ resource: 'invoice:admin', action: 'update' })
  remind() {
    return this.finance.sendPaymentReminders();
  }

  @Post('refunds')
  @Audit('PAYMENT')
  @ApiOperation({ summary: 'Record a refund or payment reversal' })
  @RequirePermission({ resource: 'invoice:admin', action: 'update' })
  refund(@Body() dto: CreateRefundDto, @AuthUser() user: AuthSession['user']) {
    return this.finance.refund(dto, user.id);
  }

  @Get('refunds')
  @ApiOperation({ summary: 'List refunds and reversals' })
  @RequirePermission({ resource: 'invoice:admin', action: 'list' })
  refunds() {
    return this.finance.listRefunds();
  }

  @Get('invoices/:referenceId/pdf')
  @ApiOperation({ summary: 'Download invoice PDF' })
  @RequirePermission({ resource: 'invoice:own', action: 'read' })
  async invoicePdf(
    @Param('referenceId') referenceId: string,
    @AuthUser() user: AuthSession['user'],
  ) {
    const { fileName, pdf } = await this.finance.invoicePdf(
      referenceId,
      user.id,
    );
    return new StreamableFile(pdf, {
      type: 'application/pdf',
      disposition: `attachment; filename="${fileName}"`,
    });
  }

  @Get('admin/invoices/:referenceId/pdf')
  @ApiOperation({ summary: 'Admin download invoice PDF' })
  @RequirePermission({ resource: 'invoice:admin', action: 'read' })
  async adminInvoicePdf(@Param('referenceId') referenceId: string) {
    const { fileName, pdf } = await this.finance.invoicePdf(referenceId);
    return new StreamableFile(pdf, {
      type: 'application/pdf',
      disposition: `attachment; filename="${fileName}"`,
    });
  }
}
