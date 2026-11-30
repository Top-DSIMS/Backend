import { Body, Controller, Param, Post, UseGuards } from '@nestjs/common';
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
import { CreateEnrollmentDepositDto } from './dto/create-enrollment-deposit.dto';
import { CreateWalkInEnrollmentDto } from './dto/create-walk-in-enrollment.dto';
import { WalkInEnrollmentService } from './walk-in-enrollment.service';

@ApiTags('Enrollments')
@ApiBearerAuth('access-token')
@ApiStandardAuthResponses()
@UseGuards(PermissionGuard)
@Controller('enrollments')
export class WalkInEnrollmentController {
  constructor(private readonly walkIn: WalkInEnrollmentService) {}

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

  @Post(':id/deposit')
  @Audit('PAYMENT')
  @ApiOperation({
    summary: 'Create enrollment deposit invoice (optionally mark paid)',
  })
  @ApiParam({ name: 'id' })
  @RequirePermission({ resource: 'enrollment:enrollments', action: 'create' })
  createDeposit(
    @AuthUser() user: AuthSession['user'],
    @Param('id') id: string,
    @Body() dto: CreateEnrollmentDepositDto,
  ) {
    const canMarkPaid = Boolean(
      user.permissions['enrollment:walk-in']?.includes('create') ||
      user.permissions['enrollment:enrollments']?.includes('approve'),
    );
    return this.walkIn.createDeposit(user.id, id, dto, canMarkPaid);
  }

  @Post(':id/activate')
  @Audit('APPROVE')
  @ApiOperation({
    summary: 'Activate enrollment when docs approved and deposit met',
  })
  @ApiParam({ name: 'id' })
  @RequirePermission({ resource: 'enrollment:enrollments', action: 'approve' })
  activate(@Param('id') id: string) {
    return this.walkIn.activate(id);
  }
}
