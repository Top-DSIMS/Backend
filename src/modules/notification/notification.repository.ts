import { Injectable } from '@nestjs/common';
import { buildOrderBy, type SortOrder } from '../../common/dto/pagination.dto';
import { PrismaService } from '../../prisma/prisma.service';

const NOTIFICATION_SORT_FIELDS = ['createdAt'] as const;

@Injectable()
export class NotificationRepository {
  constructor(private readonly prisma: PrismaService) {}

  async findByRecipientId(
    recipientId: string,
    limit: number,
    offset: number,
    opts?: { sortBy?: string; sortOrder?: SortOrder; read?: boolean },
  ) {
    const where: any = { recipientId };
    if (opts?.read !== undefined) {
      where.readAt = opts.read ? { not: null } : null;
    }
    const orderBy = buildOrderBy(
      opts?.sortBy,
      opts?.sortOrder,
      NOTIFICATION_SORT_FIELDS,
      'createdAt',
    );
    const [data, total] = await Promise.all([
      this.prisma.client.notification.findMany({
        where,
        orderBy,
        take: limit,
        skip: offset,
      }),
      this.prisma.client.notification.count({ where }),
    ]);
    return { data, total };
  }

  countByRecipientId(recipientId: string) {
    return this.prisma.client.notification.count({
      where: { recipientId },
    });
  }

  findById(id: string) {
    return this.prisma.client.notification.findUnique({ where: { id } });
  }

  markAsRead(id: string) {
    return this.prisma.client.notification.update({
      where: { id },
      data: { readAt: new Date() },
    });
  }

  markAllAsRead(recipientId: string) {
    return this.prisma.client.notification.updateMany({
      where: { recipientId, readAt: null },
      data: { readAt: new Date() },
    });
  }

  delete(id: string) {
    return this.prisma.client.notification.delete({ where: { id } });
  }

  countUnread(recipientId: string) {
    return this.prisma.client.notification.count({
      where: { recipientId, readAt: null },
    });
  }

  deleteMany(ids: string[], recipientId: string) {
    return this.prisma.client.notification.deleteMany({
      where: { id: { in: ids }, recipientId },
    });
  }

  create(data: {
    recipientId: string;
    senderId?: string;
    title?: string;
    content: string;
    entityType: string;
    entityId: string;
  }) {
    return this.prisma.client.notification.create({ data: data as any });
  }
}
