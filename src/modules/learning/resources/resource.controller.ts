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
import { LearningMaterialKind } from '../../../../prisma/generated/client';
import type { AuthSession } from '../../../auth/auth.service';
import { AuthUser } from '../../../common/decorators/auth-user.decorator';
import { RequirePermission } from '../../../common/decorators/require-permission.decorator';
import { PermissionGuard } from '../../../common/guards/permission.guard';
import { Audit } from '../../../common/interceptors/audit-log.interceptor';
import { ParseUuidPipe } from '../../../common/pipes/parse-uuid.pipe';
import { ApiStandardAuthResponses } from '../../../common/swagger/standard-api-responses.decorator';
import {
  canManageResources,
  LEARNING_PERMISSIONS,
} from '../shared/learning.constants';
import { CreateResourceDto } from './dto/create-resource.dto';
import { UpdateResourceDto } from './dto/update-resource.dto';
import { ResourceService } from './resource.service';

@ApiTags('Learning — Resources')
@ApiBearerAuth('access-token')
@ApiStandardAuthResponses()
@UseGuards(PermissionGuard)
@Controller('learning/resources')
export class ResourceController {
  constructor(private readonly resources: ResourceService) {}

  @Post()
  @Audit('CREATE')
  @ApiOperation({
    summary: 'Create intro card / tip / downloadable resource (theory teacher)',
  })
  @RequirePermission({
    resource: LEARNING_PERMISSIONS.resources,
    action: 'create',
  })
  create(
    @AuthUser() user: AuthSession['user'],
    @Body() dto: CreateResourceDto,
  ) {
    return this.resources.create(dto, user.id);
  }

  @Get('progress/me')
  @ApiOperation({ summary: 'My assigned learning resource progress' })
  @RequirePermission({
    resource: LEARNING_PERMISSIONS.progress,
    action: 'read',
  })
  myProgress(@AuthUser() user: AuthSession['user']) {
    return this.resources.myProgress(user.id);
  }

  @Get()
  @ApiOperation({
    summary:
      'List learning resources (intro cards/tips filtered by enrollment for trainees)',
  })
  @ApiQuery({
    name: 'materialKind',
    required: false,
    enum: LearningMaterialKind,
  })
  @RequirePermission({
    resource: LEARNING_PERMISSIONS.resources,
    action: 'list',
  })
  list(
    @AuthUser() user: AuthSession['user'],
    @Query('materialKind') materialKind?: LearningMaterialKind,
  ) {
    const manage = canManageResources(user);
    return this.resources.list({
      includeUnpublished: manage,
      traineeUserId: manage ? undefined : user.id,
      materialKind,
    });
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get one resource library item' })
  @ApiParam({ name: 'id' })
  @RequirePermission({
    resource: LEARNING_PERMISSIONS.resources,
    action: 'read',
  })
  get(
    @AuthUser() user: AuthSession['user'],
    @Param('id', ParseUuidPipe) id: string,
  ) {
    return this.resources.getById(id, user.id, canManageResources(user));
  }

  @Get(':id/download')
  @ApiOperation({ summary: 'Get offline download URL for a resource' })
  @ApiParam({ name: 'id' })
  @RequirePermission({
    resource: LEARNING_PERMISSIONS.resources,
    action: 'read',
  })
  download(
    @AuthUser() user: AuthSession['user'],
    @Param('id', ParseUuidPipe) id: string,
  ) {
    return this.resources.getDownload(id, user.id, canManageResources(user));
  }

  @Post(':id/complete')
  @ApiOperation({ summary: 'Mark an assigned learning resource as completed' })
  @ApiParam({ name: 'id' })
  @RequirePermission({
    resource: LEARNING_PERMISSIONS.progress,
    action: 'update',
  })
  complete(
    @AuthUser() user: AuthSession['user'],
    @Param('id', ParseUuidPipe) id: string,
  ) {
    return this.resources.complete(id, user.id);
  }

  @Patch(':id')
  @Audit('UPDATE')
  @ApiOperation({ summary: 'Update a resource (theory teacher)' })
  @ApiParam({ name: 'id' })
  @RequirePermission({
    resource: LEARNING_PERMISSIONS.resources,
    action: 'update',
  })
  update(
    @Param('id', ParseUuidPipe) id: string,
    @Body() dto: UpdateResourceDto,
  ) {
    return this.resources.update(id, dto);
  }

  @Delete(':id')
  @Audit('DELETE')
  @ApiOperation({ summary: 'Archive a learning resource' })
  @ApiParam({ name: 'id' })
  @RequirePermission({
    resource: LEARNING_PERMISSIONS.resources,
    action: 'update',
  })
  remove(@Param('id', ParseUuidPipe) id: string) {
    return this.resources.archive(id);
  }
}
