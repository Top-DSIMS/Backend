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
  ApiBody,
  ApiCreatedResponse,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiQuery,
  ApiTags,
} from '@nestjs/swagger';
import { queryInt } from '../../common/utils/query-int.util';
import { ApiStandardAuthResponses } from '../../common/swagger/standard-api-responses.decorator';
import { AuthUser } from '../../common/decorators/auth-user.decorator';
import { RequirePermission } from '../../common/decorators/require-permission.decorator';
import { PermissionGuard } from '../../common/guards/permission.guard';
import { ParseUuidPipe } from '../../common/pipes/parse-uuid.pipe';
import type { AuthSession } from '../../auth/auth.service';
import { PrismaService } from '../../prisma/prisma.service';
import { resolveUserId } from '../../utils/resolve-user-id';
import { BulkNotificationDto } from './dto/bulk-notification.dto';
import {
  type DeliveryStatus,
  NotificationDispatcherService,
} from './notification-dispatcher.service';
import { NotificationService } from './notification.service';

@ApiTags('Notifications')
@ApiBearerAuth('access-token')
@ApiStandardAuthResponses()
@UseGuards(PermissionGuard)
@Controller('notifications')
export class NotificationController {
  constructor(
    private readonly notificationService: NotificationService,
    private readonly dispatcher: NotificationDispatcherService,
    private readonly prisma: PrismaService,
  ) {}

  @Get()
  @ApiOperation({ summary: "List the authenticated user's notifications" })
  @ApiQuery({ name: 'limit', required: false, type: Number, example: 20 })
  @ApiQuery({ name: 'offset', required: false, type: Number, example: 0 })
  @ApiQuery({
    name: 'sortBy',
    required: false,
    enum: ['createdAt'],
    description: 'Sort field',
  })
  @ApiQuery({
    name: 'sortOrder',
    required: false,
    enum: ['asc', 'desc'],
    description: 'Sort direction',
  })
  @ApiQuery({
    name: 'read',
    required: false,
    type: Boolean,
    description: 'Filter by read status (true = read, false = unread)',
  })
  @ApiOkResponse({
    description:
      'Paginated notifications: { data, total, limit, offset, page }',
  })
  @RequirePermission({ resource: 'notification:inbox', action: 'list' })
  findAll(
    @AuthUser() user: AuthSession['user'],
    @Query('limit') limit?: number,
    @Query('offset') offset?: number,
    @Query('sortBy') sortBy?: string,
    @Query('sortOrder') sortOrder?: 'asc' | 'desc',
    @Query('read') read?: string,
  ) {
    const limitNum = queryInt(limit, { min: 1, max: 100 }) ?? 20;
    const offsetNum = queryInt(offset) ?? 0;
    const readFilter =
      read === 'true' ? true : read === 'false' ? false : undefined;
    return this.notificationService.findByRecipientId(
      user.id,
      limitNum,
      offsetNum,
      { sortBy, sortOrder, read: readFilter },
    );
  }

  @Get('unread-count')
  @ApiOperation({
    summary: 'Get count of unread notifications for the authenticated user',
  })
  @ApiOkResponse({ description: '{ count: number }' })
  @RequirePermission({ resource: 'notification:inbox', action: 'read' })
  async getUnreadCount(@AuthUser() user: AuthSession['user']) {
    const count = await this.notificationService.countUnread(user.id);
    return { count };
  }

  @Delete()
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Bulk delete notifications by IDs' })
  @ApiBody({
    schema: {
      type: 'object',
      required: ['ids'],
      properties: {
        ids: {
          type: 'array',
          items: { type: 'string', format: 'uuid' },
          example: ['uuid-1', 'uuid-2'],
        },
      },
    },
  })
  @ApiNoContentResponse({ description: 'Notifications deleted' })
  @RequirePermission({ resource: 'notification:inbox', action: 'delete' })
  removeMany(
    @Body('ids') ids: string[],
    @AuthUser() user: AuthSession['user'],
  ) {
    return this.notificationService.removeMany(ids, user.id);
  }

  @Patch('read-all')
  @ApiOperation({
    summary: 'Mark all notifications as read for the authenticated user',
  })
  @ApiOkResponse({ description: 'All notifications marked as read' })
  @RequirePermission({ resource: 'notification:inbox', action: 'update' })
  markAllAsRead(@AuthUser() user: AuthSession['user']) {
    return this.notificationService.markAllAsRead(user.id);
  }

  @Patch(':id/read')
  @ApiOperation({ summary: 'Mark a single notification as read' })
  @ApiParam({ name: 'id', description: 'Notification UUID' })
  @ApiOkResponse({ description: 'Notification marked as read' })
  @ApiNotFoundResponse({ description: 'Notification not found' })
  @RequirePermission({ resource: 'notification:inbox', action: 'update' })
  markAsRead(
    @Param('id', ParseUuidPipe) id: string,
    @AuthUser() user: AuthSession['user'],
  ) {
    return this.notificationService.markAsRead(id, user.id);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Delete a notification' })
  @ApiParam({ name: 'id', description: 'Notification UUID' })
  @ApiNoContentResponse({ description: 'Notification deleted' })
  @ApiNotFoundResponse({ description: 'Notification not found' })
  @RequirePermission({ resource: 'notification:inbox', action: 'delete' })
  remove(
    @Param('id', ParseUuidPipe) id: string,
    @AuthUser() user: AuthSession['user'],
  ) {
    return this.notificationService.remove(id, user.id);
  }

  // ── Bulk send ──────────────────────────────────────────────────────────────

  @Post('bulk')
  @RequirePermission({ resource: 'notification:inbox', action: 'create' })
  @ApiOperation({
    summary: 'Send a notification to multiple users across selected channels',
    description:
      'Admin-only. Dispatches in-app, SMS, email, and/or push notifications to all specified recipients in parallel.',
  })
  @ApiCreatedResponse({
    description:
      '{ dispatched, recipients, channels: { EMAIL: { SENT, SKIPPED, FAILED } }, results } — SENT means the provider accepted the message',
  })
  async sendBulk(@Body() dto: BulkNotificationDto) {
    const resolvedIds = await Promise.all(
      dto.recipientIds.map((id) => resolveUserId(this.prisma.client, id)),
    );
    const results = await this.dispatcher.dispatchMany(resolvedIds, {
      title: dto.title,
      content: dto.content,
      html: dto.html,
      entityType: dto.entityType,
      entityId: dto.entityId,
      channels: dto.channels,
    });
    const channels: Record<string, Record<DeliveryStatus, number>> = {};
    for (const { channel, status } of results.flatMap((r) => r.channels)) {
      channels[channel] ??= { SENT: 0, SKIPPED: 0, FAILED: 0 };
      channels[channel][status] += 1;
    }
    return {
      /** Recipients reached on at least one channel. */
      dispatched: results.filter((r) =>
        r.channels.some((c) => c.status === 'SENT'),
      ).length,
      recipients: resolvedIds.length,
      channels,
      results,
    };
  }
}
