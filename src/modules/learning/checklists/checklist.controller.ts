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
  canManageChecklists,
  LEARNING_PERMISSIONS,
} from '../shared/learning.constants';
import { ChecklistService } from './checklist.service';
import {
  CreateChecklistDto,
  CreateChecklistItemDto,
} from './dto/create-checklist.dto';
import {
  GetChecklistByLicenseClassQueryDto,
  ListChecklistsQueryDto,
  UpdateChecklistItemDto,
} from './dto/list-checklists-query.dto';
import { UpdateChecklistDto } from './dto/update-checklist.dto';

@ApiTags('Learning — Competency Checklists')
@ApiBearerAuth('access-token')
@ApiStandardAuthResponses()
@UseGuards(PermissionGuard)
@Controller('learning/checklists')
export class ChecklistController {
  constructor(private readonly checklists: ChecklistService) {}

  @Post()
  @Audit('CREATE')
  @ApiOperation({
    summary: 'Create a practical driving competency checklist (staff/trainer)',
  })
  @ApiCreatedResponse({ description: 'Competency checklist created' })
  @RequirePermission({
    resource: LEARNING_PERMISSIONS.checklists,
    action: 'create',
  })
  create(
    @AuthUser() user: AuthSession['user'],
    @Body() dto: CreateChecklistDto,
  ) {
    return this.checklists.create(user.id, dto);
  }

  @Get()
  @ApiOperation({
    summary: 'List competency checklists (filterable by licenseClass, status)',
  })
  @ApiOkResponse({ description: 'Paginated competency checklists' })
  @RequirePermission({
    resource: LEARNING_PERMISSIONS.checklists,
    action: 'list',
  })
  list(
    @AuthUser() user: AuthSession['user'],
    @Query() query: ListChecklistsQueryDto,
  ) {
    return this.checklists.list(query, canManageChecklists(user));
  }

  @Get('by-license-class/:licenseClass')
  @ApiOperation({
    summary:
      'Retrieve active competency checklists and active criteria for a driving license class',
  })
  @ApiParam({ name: 'licenseClass', example: 'B' })
  @ApiOkResponse({
    description: 'Active checklists and active competency criteria',
  })
  @RequirePermission({
    resource: LEARNING_PERMISSIONS.checklists,
    action: 'read',
  })
  byLicenseClass(
    @Param('licenseClass') licenseClass: string,
    @Query() query: GetChecklistByLicenseClassQueryDto,
  ) {
    return this.checklists.getByLicenseClass(
      licenseClass,
      query.traineeProfileId,
    );
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get a competency checklist by ID' })
  @ApiParam({ name: 'id' })
  @RequirePermission({
    resource: LEARNING_PERMISSIONS.checklists,
    action: 'read',
  })
  get(
    @AuthUser() user: AuthSession['user'],
    @Param('id', ParseUuidPipe) id: string,
  ) {
    return this.checklists.getById(id, canManageChecklists(user));
  }

  @Patch(':id')
  @Audit('UPDATE')
  @ApiOperation({ summary: 'Update a competency checklist (staff/trainer)' })
  @ApiParam({ name: 'id' })
  @RequirePermission({
    resource: LEARNING_PERMISSIONS.checklists,
    action: 'update',
  })
  update(
    @Param('id', ParseUuidPipe) id: string,
    @Body() dto: UpdateChecklistDto,
  ) {
    return this.checklists.update(id, dto);
  }

  @Post(':id/items')
  @Audit('CREATE')
  @ApiOperation({
    summary: 'Add a competency criterion to a checklist (staff/trainer)',
  })
  @ApiParam({ name: 'id' })
  @ApiCreatedResponse({ description: 'Competency criterion added' })
  @RequirePermission({
    resource: LEARNING_PERMISSIONS.checklists,
    action: 'update',
  })
  addItem(
    @Param('id', ParseUuidPipe) id: string,
    @Body() dto: CreateChecklistItemDto,
  ) {
    return this.checklists.addItem(id, dto);
  }

  @Patch(':id/items/:itemId')
  @Audit('UPDATE')
  @ApiOperation({
    summary: 'Update a competency criterion in a checklist (staff/trainer)',
  })
  @ApiParam({ name: 'id' })
  @ApiParam({ name: 'itemId' })
  @RequirePermission({
    resource: LEARNING_PERMISSIONS.checklists,
    action: 'update',
  })
  updateItem(
    @Param('id', ParseUuidPipe) id: string,
    @Param('itemId', ParseUuidPipe) itemId: string,
    @Body() dto: UpdateChecklistItemDto,
  ) {
    return this.checklists.updateItem(id, itemId, dto);
  }

  @Delete(':id/items/:itemId')
  @Audit('DELETE')
  @ApiOperation({
    summary:
      'Deactivate a competency criterion in a checklist (preserves historical scores)',
  })
  @ApiParam({ name: 'id' })
  @ApiParam({ name: 'itemId' })
  @RequirePermission({
    resource: LEARNING_PERMISSIONS.checklists,
    action: 'delete',
  })
  deactivateItem(
    @Param('id', ParseUuidPipe) id: string,
    @Param('itemId', ParseUuidPipe) itemId: string,
  ) {
    return this.checklists.deactivateItem(id, itemId);
  }
}
