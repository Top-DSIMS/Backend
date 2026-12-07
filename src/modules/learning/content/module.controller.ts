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
import { CreateModuleDto } from './dto/create-module.dto';
import { UpdateModuleDto } from './dto/update-module.dto';
import { ModuleService } from './module.service';

@ApiTags('Learning — Modules')
@ApiBearerAuth('access-token')
@ApiStandardAuthResponses()
@UseGuards(PermissionGuard)
@Controller('learning')
export class ModuleController {
  constructor(private readonly modules: ModuleService) {}

  @Post('courses/:courseId/modules')
  @Audit('CREATE')
  @ApiOperation({ summary: 'Create a module under a course (staff)' })
  @ApiParam({ name: 'courseId' })
  @ApiCreatedResponse({ description: 'Module created' })
  @RequirePermission({
    resource: LEARNING_PERMISSIONS.content,
    action: 'create',
  })
  create(
    @Param('courseId', ParseUuidPipe) courseId: string,
    @Body() dto: CreateModuleDto,
  ) {
    return this.modules.create(courseId, dto);
  }

  @Get('courses/:courseId/modules')
  @ApiOperation({
    summary: 'List modules in a course (published modules only for trainees)',
  })
  @ApiParam({ name: 'courseId' })
  @ApiOkResponse({ description: 'Modules ordered by sortOrder' })
  @RequirePermission({
    resource: LEARNING_PERMISSIONS.content,
    action: 'list',
  })
  list(
    @AuthUser() user: AuthSession['user'],
    @Param('courseId', ParseUuidPipe) courseId: string,
  ) {
    return this.modules.list(courseId, canManageLearning(user));
  }

  @Patch('modules/:id')
  @Audit('UPDATE')
  @ApiOperation({
    summary: 'Update a module title, ordering or status (staff)',
  })
  @ApiParam({ name: 'id' })
  @RequirePermission({
    resource: LEARNING_PERMISSIONS.content,
    action: 'update',
  })
  update(@Param('id', ParseUuidPipe) id: string, @Body() dto: UpdateModuleDto) {
    return this.modules.update(id, dto);
  }
}
