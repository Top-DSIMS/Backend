import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiParam,
  ApiTags,
} from '@nestjs/swagger';
import type { AuthSession } from '../../../auth/auth.service';
import { AuthUser } from '../../../common/decorators/auth-user.decorator';
import { RequirePermission } from '../../../common/decorators/require-permission.decorator';
import { PermissionGuard } from '../../../common/guards/permission.guard';
import { Audit } from '../../../common/interceptors/audit-log.interceptor';
import { ApiStandardAuthResponses } from '../../../common/swagger/standard-api-responses.decorator';
import { PatchEnrollmentStatusDto } from '../history/dto/patch-enrollment-status.dto';
import { EnrollmentStatusService } from '../history/enrollment-status.service';
import { EnrollmentTheoryService } from '../history/enrollment-theory.service';
import { CreateEnrollmentCheckoutDto } from '../payments/dto/create-enrollment-checkout.dto';
import { CreateEnrollmentInvoiceDto } from '../payments/dto/create-enrollment-invoice.dto';
import { EnrollmentPaymentService } from '../payments/enrollment-payment.service';
import { CreateWalkInEnrollmentDto } from './dto/create-walk-in-enrollment.dto';
import { WalkInEnrollmentService } from './walk-in-enrollment.service';

@ApiTags('Enrollments')
@ApiBearerAuth('access-token')
@ApiStandardAuthResponses()
@UseGuards(PermissionGuard)
@Controller('enrollments')
export class WalkInEnrollmentController {
  constructor(
    private readonly walkIn: WalkInEnrollmentService,
    private readonly payments: EnrollmentPaymentService,
    private readonly theory: EnrollmentTheoryService,
    private readonly statuses: EnrollmentStatusService,
  ) {}

  @Post('walk-in')
  @Audit('CREATE')
  @ApiOperation({
    summary: 'Registrar walk-in: create account + trainee enrollment',
  })
  @RequirePermission({ resource: 'enrollment:walk-in', action: 'create' })
  createWalkIn(
    @AuthUser() user: AuthSession['user'],
    @Body() dto: CreateWalkInEnrollmentDto,
  ) {
    return this.walkIn.createWalkIn(user.id, dto);
  }

  @Post(':id/invoices')
  @Audit('PAYMENT')
  @ApiOperation({
    summary: 'Create first FULL or 50% registration invoice',
  })
  @ApiParam({ name: 'id' })
  @RequirePermission({ resource: 'enrollment:enrollments', action: 'create' })
  createInvoice(
    @AuthUser() user: AuthSession['user'],
    @Param('id') id: string,
    @Body() dto: CreateEnrollmentInvoiceDto,
  ) {
    const canMarkPaid = Boolean(
      user.permissions['enrollment:walk-in']?.includes('create') ||
      user.permissions['enrollment:enrollments']?.includes('approve'),
    );
    return this.payments.createFirstInvoice(
      user.id,
      user.email,
      id,
      dto,
      canMarkPaid,
    );
  }

  @Post(':id/remaining-invoice')
  @Audit('PAYMENT')
  @ApiOperation({
    summary: 'Invoice remaining 50% after theory completion',
  })
  @ApiParam({ name: 'id' })
  @RequirePermission({ resource: 'enrollment:enrollments', action: 'create' })
  createRemainingInvoice(
    @AuthUser() user: AuthSession['user'],
    @Param('id') id: string,
    @Body() dto: CreateEnrollmentInvoiceDto,
  ) {
    const canMarkPaid = Boolean(
      user.permissions['enrollment:walk-in']?.includes('create') ||
      user.permissions['enrollment:enrollments']?.includes('approve'),
    );
    return this.payments.createRemainingInvoice(user.id, id, dto, canMarkPaid);
  }

  @Post(':id/checkout')
  @Audit('PAYMENT')
  @ApiOperation({
    summary: 'Start Chapa/Stripe checkout for the open enrollment invoice',
  })
  @ApiParam({ name: 'id' })
  @RequirePermission({ resource: 'enrollment:enrollments', action: 'create' })
  checkout(
    @AuthUser() user: AuthSession['user'],
    @Param('id') id: string,
    @Body() dto: CreateEnrollmentCheckoutDto,
  ) {
    return this.payments.checkout(user.id, user.email, id, dto);
  }

  @Post(':id/activate')
  @Audit('APPROVE')
  @ApiOperation({
    summary:
      'Move enrollment to Waiting for Class Formation when docs and first payment are complete',
  })
  @ApiParam({ name: 'id' })
  @RequirePermission({ resource: 'enrollment:enrollments', action: 'approve' })
  activate(@AuthUser() user: AuthSession['user'], @Param('id') id: string) {
    return this.walkIn.activate(id, user.id);
  }

  @Post(':id/theory-complete')
  @Audit('UPDATE')
  @ApiOperation({ summary: 'Registrar marks theory session complete' })
  @ApiParam({ name: 'id' })
  @RequirePermission({ resource: 'enrollment:enrollments', action: 'approve' })
  theoryComplete(
    @AuthUser() user: AuthSession['user'],
    @Param('id') id: string,
  ) {
    return this.theory.markTheoryComplete(user.id, id);
  }

  @Patch(':id/status')
  @Audit('UPDATE')
  @ApiOperation({
    summary:
      'Registrar status transition: In Training, Training Completed, Eligible for National Examination',
  })
  @ApiParam({ name: 'id' })
  @RequirePermission({ resource: 'enrollment:enrollments', action: 'approve' })
  patchStatus(
    @AuthUser() user: AuthSession['user'],
    @Param('id') id: string,
    @Body() dto: PatchEnrollmentStatusDto,
  ) {
    return this.statuses.patchStatus(user.id, id, dto);
  }

  @Get(':id/national-exam-eligibility')
  @ApiOperation({
    summary:
      'Check whether the student meets school conditions for the national examination',
  })
  @ApiParam({ name: 'id' })
  @RequirePermission({ resource: 'enrollment:enrollments', action: 'read' })
  nationalExamEligibility(
    @AuthUser() user: AuthSession['user'],
    @Param('id') id: string,
  ) {
    const canManage = Boolean(
      user.permissions['enrollment:enrollments']?.includes('approve') ||
      user.permissions['enrollment:walk-in']?.includes('create'),
    );
    return this.statuses.evaluateNationalExamEligibility(
      id,
      user.id,
      canManage,
    );
  }

  @Get(':id/history')
  @ApiOperation({ summary: 'Enrollment registration and status history' })
  @ApiParam({ name: 'id' })
  @RequirePermission({ resource: 'enrollment:history', action: 'read' })
  history(@AuthUser() user: AuthSession['user'], @Param('id') id: string) {
    const canManage = Boolean(
      user.permissions['enrollment:enrollments']?.includes('approve') ||
      user.permissions['enrollment:walk-in']?.includes('create'),
    );
    return this.statuses.history(user.id, id, canManage);
  }
}
