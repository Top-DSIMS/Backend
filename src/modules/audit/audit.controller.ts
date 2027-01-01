import { Controller, Get, Param, Query, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiQuery,
  ApiTags,
} from '@nestjs/swagger';
import { queryInt } from '../../common/utils/query-int.util';
import { ApiStandardAuthResponses } from '../../common/swagger/standard-api-responses.decorator';
import { RequirePermission } from '../../common/decorators/require-permission.decorator';
import { PermissionGuard } from '../../common/guards/permission.guard';
import { ParseUuidPipe } from '../../common/pipes/parse-uuid.pipe';
import { AuditReadService } from './audit-read.service';

@ApiTags('Audit Logs')
@ApiBearerAuth('access-token')
@ApiStandardAuthResponses()
@Controller('audit-logs')
export class AuditController {
  constructor(private readonly auditReadService: AuditReadService) {}

  @Get()
  @UseGuards(PermissionGuard)
  @RequirePermission({ resource: 'system:audit-log', action: 'list' })
  @ApiOperation({
    summary:
      'List audit logs with optional filters: actorUserId, actorUserIds, entityType, entityId, action, actionIn, actionNotIn, messageContains, from, to, ip, ipContains, workspaceId, projectId, ids',
  })
  @ApiQuery({ name: 'actorUserId', required: false })
  @ApiQuery({
    name: 'actorUserIds',
    required: false,
    description: 'Comma-separated actor user IDs',
  })
  @ApiQuery({ name: 'entityType', required: false })
  @ApiQuery({ name: 'entityId', required: false })
  @ApiQuery({
    name: 'action',
    required: false,
    description: 'Single AuditActionType enum value',
  })
  @ApiQuery({
    name: 'actionIn',
    required: false,
    description: 'Comma-separated actions (IN filter)',
  })
  @ApiQuery({
    name: 'actionNotIn',
    required: false,
    description: 'Comma-separated actions to exclude',
  })
  @ApiQuery({
    name: 'messageContains',
    required: false,
    description: 'Search in message (case-insensitive)',
  })
  @ApiQuery({ name: 'from', required: false, description: 'ISO date string' })
  @ApiQuery({ name: 'to', required: false, description: 'ISO date string' })
  @ApiQuery({ name: 'ip', required: false, description: 'Exact IP match' })
  @ApiQuery({ name: 'ipContains', required: false, description: 'IP contains' })
  @ApiQuery({
    name: 'workspaceId',
    required: false,
    description: 'Filter by metadata.workspaceId',
  })
  @ApiQuery({
    name: 'projectId',
    required: false,
    description: 'Filter by metadata.projectId',
  })
  @ApiQuery({
    name: 'ids',
    required: false,
    description: 'Comma-separated audit log IDs',
  })
  @ApiQuery({
    name: 'limit',
    required: false,
    type: Number,
    description: 'Max 200, default 50',
  })
  @ApiQuery({ name: 'offset', required: false, type: Number })
  @ApiQuery({
    name: 'sortBy',
    required: false,
    enum: ['createdAt', 'action', 'entityType', 'actorUserId', 'ip'],
    description: 'Sort field',
  })
  @ApiQuery({
    name: 'sortOrder',
    required: false,
    enum: ['asc', 'desc'],
    description: 'Sort direction',
  })
  @ApiOkResponse({ description: 'Paginated array of audit log entries' })
  findAll(
    @Query('actorUserId') actorUserId?: string,
    @Query('actorUserIds') actorUserIds?: string,
    @Query('entityType') entityType?: string,
    @Query('entityId') entityId?: string,
    @Query('action') action?: string,
    @Query('actionIn') actionIn?: string,
    @Query('actionNotIn') actionNotIn?: string,
    @Query('messageContains') messageContains?: string,
    @Query('from') from?: string,
    @Query('to') to?: string,
    @Query('ip') ip?: string,
    @Query('ipContains') ipContains?: string,
    @Query('workspaceId') workspaceId?: string,
    @Query('projectId') projectId?: string,
    @Query('ids') ids?: string,
    @Query('limit') limit?: number,
    @Query('offset') offset?: number,
    @Query('sortBy') sortBy?: string,
    @Query('sortOrder') sortOrder?: 'asc' | 'desc',
  ) {
    return this.auditReadService.findAll({
      actorUserId,
      actorUserIds,
      entityType,
      entityId,
      action,
      actionIn,
      actionNotIn,
      messageContains,
      from,
      to,
      ip,
      ipContains,
      workspaceId,
      projectId,
      ids,
      limit: queryInt(limit, { min: 1, max: 100 }),
      offset: queryInt(offset),
      sortBy,
      sortOrder,
    });
  }

  @Get(':id')
  @UseGuards(PermissionGuard)
  @RequirePermission({
    resource: 'system:audit-log',
    action: 'read',
    resourceIdParam: 'id',
  })
  @ApiOperation({ summary: 'Get a single audit log entry by ID' })
  @ApiParam({ name: 'id', description: 'Audit log entry UUID' })
  @ApiOkResponse({ description: 'Audit log entry' })
  @ApiNotFoundResponse({ description: 'Audit log not found' })
  findOne(@Param('id', ParseUuidPipe) id: string) {
    return this.auditReadService.findById(id);
  }
}
