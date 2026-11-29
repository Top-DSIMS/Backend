import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiQuery,
  ApiTags,
} from '@nestjs/swagger';
import { ApiStandardAuthResponses } from '../../common/swagger/standard-api-responses.decorator';
import { RequirePermission } from '../../common/decorators/require-permission.decorator';
import { PermissionGuard } from '../../common/guards/permission.guard';
import { Audit } from '../../common/interceptors/audit-log.interceptor';
import { AuthUser } from '../../common/decorators/auth-user.decorator';
import type { AuthSession } from '../../auth/auth.service';
import { CreateAnnouncementDto } from './dto/create-announcement.dto';
import { UpdateAnnouncementDto } from './dto/update-announcement.dto';
import { AnnouncementResponseDto } from './dto/announcement-response.dto';
import { ListAnnouncementsQueryDto } from './dto/list-announcements-query.dto';
import { AnnouncementService } from './announcement.service';

@ApiTags('Announcements')
@ApiBearerAuth('access-token')
@ApiStandardAuthResponses()
@UseGuards(PermissionGuard)
@Controller('announcements')
export class AnnouncementController {
  constructor(private readonly announcementService: AnnouncementService) {}

  // ── List & read (static routes before :id) ───────────────────────────────

  @Get()
  @ApiOperation({
    summary: 'List announcements (paginated)',
  })
  @ApiOkResponse({
    description:
      'Paginated array of announcements: { data, total, page, limit, offset }',
    type: [AnnouncementResponseDto],
  })
  @RequirePermission({ resource: 'system:announcements', action: 'list' })
  findAll(
    @AuthUser() _user: AuthSession['user'],
    @Query() query: ListAnnouncementsQueryDto,
  ) {
    void _user;
    return this.announcementService.findAll({
      limit: query.limit,
      offset: query.offset,
      search: query.search,
      sortBy: query.sortBy,
      sortOrder: query.sortOrder,
      dateFrom: query.dateFrom,
      dateTo: query.dateTo,
    });
  }

  @Get('me')
  @ApiOperation({
    summary: 'Get my announcements with read status (e.g. notification bar)',
  })
  @ApiQuery({
    name: 'limit',
    required: false,
    type: Number,
    description: 'Max announcements (default 20, max 100)',
  })
  @ApiOkResponse({
    description: 'Array of announcements with readAt for current user',
  })
  @RequirePermission({ resource: 'system:announcements', action: 'list' })
  getMyAnnouncements(
    @Query('limit') limit: string | undefined,
    @AuthUser() user: AuthSession['user'],
  ) {
    const limitNum = limit != null ? Math.min(Number(limit) || 20, 100) : 20;
    return this.announcementService.findForCurrentUser(user.id, limitNum);
  }

  @Get('unread-count')
  @ApiOperation({
    summary: 'Get unread announcement count for the current user',
  })
  @ApiOkResponse({ description: 'Unread count' })
  @RequirePermission({ resource: 'system:announcements', action: 'read' })
  getUnreadCount(@AuthUser() user: AuthSession['user']) {
    return this.announcementService.getUnreadCount(user.id);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get a single announcement by ID' })
  @ApiParam({ name: 'id', description: 'Announcement UUID' })
  @ApiOkResponse({
    description: 'Announcement record',
    type: AnnouncementResponseDto,
  })
  @ApiNotFoundResponse({ description: 'Announcement not found' })
  @RequirePermission({
    resource: 'system:announcements',
    action: 'read',
    resourceIdParam: 'id',
  })
  findOne(@Param('id') id: string) {
    return this.announcementService.findById(id);
  }

  @Post()
  @Audit({ action: 'CREATE', entityType: 'Announcement' })
  @ApiOperation({ summary: 'Create a new announcement' })
  @ApiOkResponse({
    description: 'Created announcement',
    type: AnnouncementResponseDto,
  })
  @RequirePermission({ resource: 'system:announcements', action: 'create' })
  create(
    @Body() dto: CreateAnnouncementDto,
    @AuthUser() user: AuthSession['user'],
  ) {
    return this.announcementService.create(dto, user.id);
  }

  @Patch(':id')
  @Audit({
    action: 'UPDATE',
    resourceIdParam: 'id',
    entityType: 'Announcement',
  })
  @ApiOperation({ summary: 'Update an announcement' })
  @ApiParam({ name: 'id', description: 'Announcement UUID' })
  @ApiOkResponse({
    description: 'Updated announcement',
    type: AnnouncementResponseDto,
  })
  @ApiNotFoundResponse({ description: 'Announcement not found' })
  @RequirePermission({
    resource: 'system:announcements',
    action: 'update',
    resourceIdParam: 'id',
  })
  update(@Param('id') id: string, @Body() dto: UpdateAnnouncementDto) {
    return this.announcementService.update(id, dto);
  }

  @Delete(':id')
  @Audit({
    action: 'DELETE',
    resourceIdParam: 'id',
    entityType: 'Announcement',
  })
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Delete an announcement (soft delete)' })
  @ApiParam({ name: 'id', description: 'Announcement UUID' })
  @ApiNoContentResponse({ description: 'Announcement deleted' })
  @ApiNotFoundResponse({ description: 'Announcement not found' })
  @RequirePermission({
    resource: 'system:announcements',
    action: 'delete',
    resourceIdParam: 'id',
  })
  remove(@Param('id') id: string) {
    return this.announcementService.remove(id);
  }

  // ── Read tracking ─────────────────────────────────────────────────────────

  @Post(':id/read')
  @ApiOperation({ summary: 'Mark an announcement as read by the current user' })
  @ApiParam({ name: 'id', description: 'Announcement UUID' })
  @ApiOkResponse({ description: 'Read record created/updated' })
  @RequirePermission({
    resource: 'system:announcements',
    action: 'read',
    resourceIdParam: 'id',
  })
  markAsRead(@Param('id') id: string, @AuthUser() user: AuthSession['user']) {
    return this.announcementService.markAsRead(id, user.id);
  }

  @Get(':id/reads')
  @ApiOperation({ summary: 'List who has read an announcement' })
  @ApiParam({ name: 'id', description: 'Announcement UUID' })
  @ApiOkResponse({ description: 'Array of read records' })
  @RequirePermission({
    resource: 'system:announcements',
    action: 'read',
    resourceIdParam: 'id',
  })
  getReads(@Param('id') id: string) {
    return this.announcementService.getReads(id);
  }
}
