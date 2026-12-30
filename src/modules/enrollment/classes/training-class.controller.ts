import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiParam,
  ApiQuery,
  ApiTags,
} from '@nestjs/swagger';
import {
  LicenseCategory,
  TrainingClassStatus,
} from '../../../../prisma/generated/client';
import type { AuthSession } from '../../../auth/auth.service';
import { AuthUser } from '../../../common/decorators/auth-user.decorator';
import { RequirePermission } from '../../../common/decorators/require-permission.decorator';
import { PermissionGuard } from '../../../common/guards/permission.guard';
import { Audit } from '../../../common/interceptors/audit-log.interceptor';
import { ApiStandardAuthResponses } from '../../../common/swagger/standard-api-responses.decorator';
import { AssignClassMemberDto } from './dto/assign-class-member.dto';
import {
  CreateTrainingClassDto,
  UpdateTrainingClassScheduleDto,
} from './dto/create-training-class.dto';
import { TrainingClassService } from './training-class.service';

@ApiTags('Training Classes')
@ApiBearerAuth('access-token')
@ApiStandardAuthResponses()
@UseGuards(PermissionGuard)
@Controller('training-classes')
export class TrainingClassController {
  constructor(private readonly classes: TrainingClassService) {}

  @Post()
  @Audit('CREATE')
  @ApiOperation({ summary: 'Create a forming training class (max 25)' })
  @RequirePermission({ resource: 'enrollment:classes', action: 'create' })
  create(
    @AuthUser() user: AuthSession['user'],
    @Body() dto: CreateTrainingClassDto,
  ) {
    return this.classes.create(user.id, dto);
  }

  @Get()
  @ApiOperation({ summary: 'List training classes' })
  @ApiQuery({ name: 'branchId', required: false })
  @ApiQuery({ name: 'licenseCategory', required: false, enum: LicenseCategory })
  @ApiQuery({ name: 'status', required: false, enum: TrainingClassStatus })
  @RequirePermission({ resource: 'enrollment:classes', action: 'list' })
  list(
    @Query('branchId') branchId?: string,
    @Query('licenseCategory') licenseCategory?: LicenseCategory,
    @Query('status') status?: TrainingClassStatus,
  ) {
    return this.classes.list({ branchId, licenseCategory, status });
  }

  @Post(':id/members')
  @Audit('ASSIGN')
  @ApiOperation({ summary: 'Assign a waiting student to a class' })
  @ApiParam({ name: 'id' })
  @RequirePermission({ resource: 'enrollment:classes', action: 'assign' })
  assign(
    @AuthUser() user: AuthSession['user'],
    @Param('id') id: string,
    @Body() dto: AssignClassMemberDto,
  ) {
    return this.classes.assign(user.id, id, dto);
  }

  @Delete(':id/members/:enrollmentId')
  @Audit('UPDATE')
  @ApiOperation({ summary: 'Remove a student from a forming class' })
  @RequirePermission({ resource: 'enrollment:classes', action: 'update' })
  remove(@Param('id') id: string, @Param('enrollmentId') enrollmentId: string) {
    return this.classes.removeMember(id, enrollmentId);
  }

  @Patch(':id/schedule')
  @Audit('UPDATE')
  @ApiOperation({ summary: 'Set the planned class starting date' })
  @RequirePermission({ resource: 'enrollment:classes', action: 'update' })
  updateSchedule(
    @AuthUser() user: AuthSession['user'],
    @Param('id') id: string,
    @Body() dto: UpdateTrainingClassScheduleDto,
  ) {
    return this.classes.updateSchedule(user.id, id, dto);
  }

  @Post(':id/start')
  @Audit('UPDATE')
  @ApiOperation({ summary: 'Start a class and mark members Enrolled' })
  @RequirePermission({ resource: 'enrollment:classes', action: 'update' })
  start(@AuthUser() user: AuthSession['user'], @Param('id') id: string) {
    return this.classes.start(user.id, id);
  }
}
