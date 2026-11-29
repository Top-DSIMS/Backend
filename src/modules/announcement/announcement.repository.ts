import { Injectable } from '@nestjs/common';
import { buildOrderBy, type SortOrder } from '../../common/dto/pagination.dto';
import { isUuid } from '../../common/utils/uuid.util';
import { PrismaService } from '../../prisma/prisma.service';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyPrisma = any;

const ANNOUNCEMENT_SORT_FIELDS = ['createdAt', 'title', 'updatedAt'] as const;

@Injectable()
export class AnnouncementRepository {
  private get db(): AnyPrisma {
    return this.prisma.client as AnyPrisma;
  }

  constructor(private readonly prisma: PrismaService) {}

  async findAll(opts?: {
    limit?: number;
    offset?: number;
    search?: string;
    sortBy?: string;
    sortOrder?: SortOrder;
    dateFrom?: string;
    dateTo?: string;
  }) {
    const where: any = { deletedAt: null };
    if (opts?.search?.trim()) {
      const term = opts.search.trim();
      where.OR = [
        { title: { contains: term, mode: 'insensitive' } },
        { content: { contains: term, mode: 'insensitive' } },
      ];
    }
    if (opts?.dateFrom || opts?.dateTo) {
      const dateFilter: any = {};
      if (opts.dateFrom) dateFilter.gte = new Date(opts.dateFrom);
      if (opts.dateTo) dateFilter.lte = new Date(opts.dateTo);
      where.createdAt = dateFilter;
    }
    const limit = opts?.limit ?? 20;
    const offset = opts?.offset ?? 0;
    const orderBy = buildOrderBy(
      opts?.sortBy,
      opts?.sortOrder,
      ANNOUNCEMENT_SORT_FIELDS,
      'createdAt',
    );
    const [data, total] = await Promise.all([
      this.db.announcement.findMany({
        where,
        take: limit,
        skip: offset,
        orderBy,
      }),
      this.db.announcement.count({ where }),
    ]);
    return { data, total };
  }

  findForUser(userId: string, limit: number = 20) {
    return this.db.announcement
      .findMany({
        where: { deletedAt: null },
        orderBy: { createdAt: 'desc' },
        take: Math.min(limit, 100),
        include: {
          reads: {
            where: { userId },
            select: { readAt: true },
            take: 1,
          },
        },
      })
      .then((rows: { reads: { readAt: Date | null }[] }[]) =>
        rows.map(({ reads, ...a }) => ({
          ...a,
          readAt: reads[0]?.readAt ?? null,
        })),
      );
  }

  findById(id: string) {
    return this.db.announcement.findUnique({
      where: { id },
      include: {
        reads: {
          include: {
            user: {
              select: {
                id: true,
                name: true,
                firstName: true,
                lastName: true,
                avatar: true,
                email: true,
              },
            },
          },
          orderBy: { readAt: 'desc' },
        },
      },
    });
  }

  findByIdOrReferenceId(idOrRef: string) {
    return isUuid(idOrRef)
      ? this.db.announcement.findUnique({ where: { id: idOrRef } })
      : this.db.announcement.findUnique({ where: { referenceId: idOrRef } });
  }

  create(data: Record<string, unknown>) {
    return this.db.announcement.create({ data });
  }

  update(id: string, data: Record<string, unknown>) {
    return this.db.announcement.update({ where: { id }, data });
  }

  softDelete(id: string) {
    return this.db.announcement.update({
      where: { id },
      data: { deletedAt: new Date() },
    });
  }

  // ── Read tracking ─────────────────────────────────────────────────────────

  markAsRead(announcementId: string, userId: string) {
    return this.db.announcementRead.upsert({
      where: { announcementId_userId: { announcementId, userId } },
      create: { announcementId, userId },
      update: { readAt: new Date() },
    });
  }

  getReads(announcementId: string) {
    return this.db.announcementRead.findMany({
      where: { announcementId },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            firstName: true,
            lastName: true,
            avatar: true,
            email: true,
          },
        },
      },
      orderBy: { readAt: 'desc' },
    });
  }

  async getUnreadCount(userId: string): Promise<number> {
    const total = await this.db.announcement.count({
      where: { deletedAt: null },
    });
    const read = await this.db.announcementRead.count({
      where: {
        userId,
        announcement: { deletedAt: null },
      },
    });
    return total - read;
  }
}
