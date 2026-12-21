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
  canManageLearning,
  LEARNING_PERMISSIONS,
} from '../shared/learning.constants';
import { CourseService } from './course.service';
import { CreateCourseDto } from './dto/create-course.dto';
import { ListCoursesQueryDto } from './dto/list-courses-query.dto';
import { UpdateCourseDto } from './dto/update-course.dto';

@ApiTags('Learning — Courses')
@ApiBearerAuth('access-token')
@ApiStandardAuthResponses()
@UseGuards(PermissionGuard)
@Controller('learning/courses')
export class CourseController {
  constructor(private readonly courses: CourseService) {}

  @Post()
  @Audit('CREATE')
  @ApiOperation({ summary: 'Create a draft course (staff)' })
  @ApiCreatedResponse({ description: 'Course created in DRAFT status' })
  @RequirePermission({
    resource: LEARNING_PERMISSIONS.courses,
    action: 'create',
  })
  create(@AuthUser() user: AuthSession['user'], @Body() dto: CreateCourseDto) {
    return this.courses.create(dto, user.id);
  }

  @Get()
  @ApiOperation({
    summary:
      'List courses (published only for trainees; staff can filter by status)',
  })
  @ApiOkResponse({ description: 'Paginated courses' })
  @RequirePermission({
    resource: LEARNING_PERMISSIONS.courses,
    action: 'list',
  })
  list(
    @AuthUser() user: AuthSession['user'],
    @Query() query: ListCoursesQueryDto,
  ) {
    const manage = canManageLearning(user);
    return this.courses.list(query, manage, manage ? undefined : user.id);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get a course with its modules and lessons' })
  @ApiParam({ name: 'id' })
  @RequirePermission({
    resource: LEARNING_PERMISSIONS.courses,
    action: 'read',
  })
  get(
    @AuthUser() user: AuthSession['user'],
    @Param('id', ParseUuidPipe) id: string,
  ) {
    const manage = canManageLearning(user);
    return this.courses.getById(id, manage, manage ? undefined : user.id);
  }

  @Patch(':id')
  @Audit('UPDATE')
  @ApiOperation({ summary: 'Update course information (staff)' })
  @ApiParam({ name: 'id' })
  @RequirePermission({
    resource: LEARNING_PERMISSIONS.courses,
    action: 'update',
  })
  update(@Param('id', ParseUuidPipe) id: string, @Body() dto: UpdateCourseDto) {
    return this.courses.update(id, dto);
  }

  @Patch(':id/publish')
  @Audit({ action: 'UPDATE', includeBody: false })
  @ApiOperation({
    summary: 'Publish a course so trainees can study it (staff)',
  })
  @ApiParam({ name: 'id' })
  @RequirePermission({
    resource: LEARNING_PERMISSIONS.courses,
    action: 'update',
  })
  publish(@Param('id', ParseUuidPipe) id: string) {
    return this.courses.publish(id);
  }

  @Patch(':id/unpublish')
  @Audit({ action: 'UPDATE', includeBody: false })
  @ApiOperation({ summary: 'Return a course to DRAFT (staff)' })
  @ApiParam({ name: 'id' })
  @RequirePermission({
    resource: LEARNING_PERMISSIONS.courses,
    action: 'update',
  })
  unpublish(@Param('id', ParseUuidPipe) id: string) {
    return this.courses.unpublish(id);
  }
}
