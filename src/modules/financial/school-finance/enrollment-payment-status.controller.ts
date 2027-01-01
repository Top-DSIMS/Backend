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
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
} from '@nestjs/swagger';
import type { AuthSession } from '../../../auth/auth.service';
import { AuthUser } from '../../../common/decorators/auth-user.decorator';
import { RequirePermission } from '../../../common/decorators/require-permission.decorator';
import { PermissionGuard } from '../../../common/guards/permission.guard';
import { Audit } from '../../../common/interceptors/audit-log.interceptor';
import { ParseUuidPipe } from '../../../common/pipes/parse-uuid.pipe';
import { ApiStandardAuthResponses } from '../../../common/swagger/standard-api-responses.decorator';
import {
  ListEnrollmentPaymentsQueryDto,
  RecordEnrollmentPaymentDto,
} from './dto/enrollment-payment-status.dto';
import { EnrollmentPaymentStatusService } from './enrollment-payment-status.service';

@ApiTags('Enrollments')
@ApiBearerAuth('access-token')
@ApiStandardAuthResponses()
@UseGuards(PermissionGuard)
@Controller()
export class EnrollmentPaymentStatusController {
  constructor(private readonly payments: EnrollmentPaymentStatusService) {}

  @Get('financial/enrollments/payment-status')
  @ApiOperation({ summary: 'Payment status of every enrollment (staff)' })
  @ApiOkResponse({ description: '{ data, total, limit, offset }' })
  @RequirePermission({ resource: 'invoice:admin', action: 'list' })
  list(@Query() query: ListEnrollmentPaymentsQueryDto) {
    return this.payments.list(query);
  }

  @Get('enrollments/:id/payment-status')
  @ApiOperation({
    summary:
      'Price, paid and outstanding amounts, invoices, and what still blocks activation',
  })
  @ApiParam({ name: 'id', description: 'Enrollment UUID' })
  @RequirePermission({ resource: 'invoice:admin', action: 'read' })
  status(@Param('id', ParseUuidPipe) id: string) {
    return this.payments.getStatus(id);
  }

  @Post('enrollments/:id/payments')
  @Audit({
    action: 'PAYMENT',
    resourceIdParam: 'id',
    entityType: 'Enrollment',
  })
  @ApiOperation({
    summary:
      'Record a cash, mobile money or bank payment already received for an enrollment',
    description:
      'Issues the invoice the payment plan allows when none is open. The student is activated automatically once documents, education and first payment are complete.',
  })
  @ApiParam({ name: 'id', description: 'Enrollment UUID' })
  @ApiCreatedResponse({ description: '{ payment, paymentStatus }' })
  @ApiConflictResponse({ description: 'The invoice balance changed meanwhile' })
  @RequirePermission({ resource: 'invoice:admin', action: 'update' })
  record(
    @Param('id', ParseUuidPipe) id: string,
    @Body() dto: RecordEnrollmentPaymentDto,
    @AuthUser() user: AuthSession['user'],
  ) {
    return this.payments.record(id, dto, user);
  }
}
