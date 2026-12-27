import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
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
  canManageExams,
  LEARNING_PERMISSIONS,
} from '../shared/learning.constants';
import { CreateExamDto } from './dto/create-exam.dto';
import { ListExamsQueryDto } from './dto/list-exams-query.dto';
import { UpdateExamDto } from './dto/update-exam.dto';
import { ExamService } from './exam.service';

@ApiTags('Learning — Exams')
@ApiBearerAuth('access-token')
@ApiStandardAuthResponses()
@UseGuards(PermissionGuard)
@Controller('learning/exams')
export class ExamController {
  constructor(private readonly exams: ExamService) {}

  @Post()
  @Audit('CREATE')
  @ApiOperation({ summary: 'Create a draft mock exam (staff)' })
  @ApiCreatedResponse({ description: 'Exam created in DRAFT status' })
  @RequirePermission({
    resource: LEARNING_PERMISSIONS.exams,
    action: 'create',
  })
  create(@AuthUser() user: AuthSession['user'], @Body() dto: CreateExamDto) {
    return this.exams.create(dto, user.id);
  }

  @Get()
  @ApiOperation({
    summary:
      'List mock exams (published only for trainees; staff can filter by status)',
  })
  @ApiOkResponse({ description: 'Paginated exams' })
  @RequirePermission({
    resource: LEARNING_PERMISSIONS.exams,
    action: 'list',
  })
  list(
    @AuthUser() user: AuthSession['user'],
    @Query() query: ListExamsQueryDto,
  ) {
    const manage = canManageExams(user);
    return this.exams.list(query, manage, manage ? undefined : user.id);
  }

  @Get(':id')
  @ApiOperation({
    summary: 'Get mock exam metadata (never includes questions or answer keys)',
  })
  @ApiParam({ name: 'id' })
  @RequirePermission({
    resource: LEARNING_PERMISSIONS.exams,
    action: 'read',
  })
  get(
    @AuthUser() user: AuthSession['user'],
    @Param('id', ParseUuidPipe) id: string,
  ) {
    const manage = canManageExams(user);
    return this.exams.getById(id, manage, manage ? undefined : user.id);
  }

  @Patch(':id')
  @Audit('UPDATE')
  @ApiOperation({ summary: 'Update mock exam configuration (staff)' })
  @ApiParam({ name: 'id' })
  @RequirePermission({
    resource: LEARNING_PERMISSIONS.exams,
    action: 'update',
  })
  update(@Param('id', ParseUuidPipe) id: string, @Body() dto: UpdateExamDto) {
    return this.exams.update(id, dto);
  }

  @Patch(':id/publish')
  @Audit({ action: 'UPDATE', includeBody: false })
  @ApiOperation({
    summary: 'Publish a mock exam so trainees can take it (staff)',
  })
  @ApiParam({ name: 'id' })
  @RequirePermission({
    resource: LEARNING_PERMISSIONS.exams,
    action: 'update',
  })
  publish(@Param('id', ParseUuidPipe) id: string) {
    return this.exams.publish(id);
  }

  @Patch(':id/unpublish')
  @Audit({ action: 'UPDATE', includeBody: false })
  @ApiOperation({ summary: 'Return a mock exam to DRAFT status (staff)' })
  @ApiParam({ name: 'id' })
  @RequirePermission({
    resource: LEARNING_PERMISSIONS.exams,
    action: 'update',
  })
  unpublish(@Param('id', ParseUuidPipe) id: string) {
    return this.exams.unpublish(id);
  }
}
