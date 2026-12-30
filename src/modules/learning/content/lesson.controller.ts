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
  canManageLearning,
  LEARNING_PERMISSIONS,
} from '../shared/learning.constants';
import { CreateLessonDto } from './dto/create-lesson.dto';
import { UpdateLessonDto } from './dto/update-lesson.dto';
import { LessonService } from './lesson.service';

@ApiTags('Learning — Lessons')
@ApiBearerAuth('access-token')
@ApiStandardAuthResponses()
@UseGuards(PermissionGuard)
@Controller('learning')
export class LessonController {
  constructor(private readonly lessons: LessonService) {}

  @Post('modules/:moduleId/lessons')
  @Audit('CREATE')
  @ApiOperation({ summary: 'Create a lesson under a module (staff)' })
  @ApiParam({ name: 'moduleId' })
  @ApiCreatedResponse({ description: 'Lesson created' })
  @RequirePermission({
    resource: LEARNING_PERMISSIONS.content,
    action: 'create',
  })
  create(
    @AuthUser() user: AuthSession['user'],
    @Param('moduleId', ParseUuidPipe) moduleId: string,
    @Body() dto: CreateLessonDto,
  ) {
    return this.lessons.create(moduleId, dto, user.id);
  }

  @Get('modules/:moduleId/lessons')
  @ApiOperation({
    summary: 'List lessons in a module (published lessons only for trainees)',
  })
  @ApiParam({ name: 'moduleId' })
  @ApiOkResponse({ description: 'Lessons ordered by sortOrder' })
  @RequirePermission({
    resource: LEARNING_PERMISSIONS.content,
    action: 'list',
  })
  list(
    @AuthUser() user: AuthSession['user'],
    @Param('moduleId', ParseUuidPipe) moduleId: string,
  ) {
    return this.lessons.list(moduleId, canManageLearning(user));
  }

  @Get('lessons/:id')
  @ApiOperation({
    summary: 'Get one lesson with its module and course context',
  })
  @ApiParam({ name: 'id' })
  @RequirePermission({
    resource: LEARNING_PERMISSIONS.content,
    action: 'read',
  })
  get(
    @AuthUser() user: AuthSession['user'],
    @Param('id', ParseUuidPipe) id: string,
  ) {
    return this.lessons.getById(id, canManageLearning(user), user.id);
  }

  @Patch('lessons/:id')
  @Audit('UPDATE')
  @ApiOperation({ summary: 'Update a lesson or its content (staff)' })
  @ApiParam({ name: 'id' })
  @RequirePermission({
    resource: LEARNING_PERMISSIONS.content,
    action: 'update',
  })
  update(@Param('id', ParseUuidPipe) id: string, @Body() dto: UpdateLessonDto) {
    return this.lessons.update(id, dto);
  }

  @Get('lessons/:id/download')
  @ApiOperation({ summary: 'Get offline download URL for a lesson' })
  @ApiParam({ name: 'id' })
  @RequirePermission({
    resource: LEARNING_PERMISSIONS.content,
    action: 'read',
  })
  download(
    @AuthUser() user: AuthSession['user'],
    @Param('id', ParseUuidPipe) id: string,
  ) {
    return this.lessons.getDownload(id, user.id, canManageLearning(user));
  }
}
