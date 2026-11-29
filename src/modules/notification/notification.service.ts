import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { NotificationRepository } from './notification.repository';

@Injectable()
export class NotificationService {
  constructor(
    private readonly notificationRepository: NotificationRepository,
  ) {}

  async findByRecipientId(
    recipientId: string,
    limit = 20,
    offset = 0,
    opts?: { sortBy?: string; sortOrder?: 'asc' | 'desc'; read?: boolean },
  ) {
    const take = Math.min(limit, 100);
    const { data, total } = await this.notificationRepository.findByRecipientId(
      recipientId,
      take,
      offset,
      opts,
    );
    return {
      data,
      total,
      limit: take,
      offset,
      page: Math.floor(offset / take) + 1,
    };
  }

  async findById(id: string) {
    const notification = await this.notificationRepository.findById(id);
    if (!notification)
      throw new NotFoundException(`Notification ${id} not found`);
    return notification;
  }

  async markAsRead(id: string, recipientId: string) {
    const notification = await this.findById(id);
    if (notification.recipientId !== recipientId) {
      throw new ForbiddenException(
        'You can only mark your own notifications as read',
      );
    }
    return this.notificationRepository.markAsRead(id);
  }

  markAllAsRead(recipientId: string) {
    return this.notificationRepository.markAllAsRead(recipientId);
  }

  async remove(id: string, recipientId: string) {
    const notification = await this.findById(id);
    if (notification.recipientId !== recipientId) {
      throw new ForbiddenException(
        'You can only delete your own notifications',
      );
    }
    return this.notificationRepository.delete(id);
  }

  countUnread(recipientId: string) {
    return this.notificationRepository.countUnread(recipientId);
  }

  removeMany(ids: string[], recipientId: string) {
    return this.notificationRepository.deleteMany(ids, recipientId);
  }

  /**
   * Creates a notification for a user. Call this from any service that needs
   * to notify a user (approvals, task assignments, document shares, announcements).
   */
  dispatch(data: {
    recipientId: string;
    senderId?: string;
    title?: string;
    content: string;
    entityType: string;
    entityId: string;
  }) {
    return this.notificationRepository.create(data);
  }
}
