import { Injectable, NotFoundException } from '@nestjs/common';
import { paginatedResponse } from '../../utils/paginate';
import { generateReferenceId } from '../../utils/reference-id';
import { PrismaService } from '../../prisma/prisma.service';
import {
  NotificationChannel,
  NotificationDispatcherService,
} from '../notification/notification-dispatcher.service';
import { CreateAnnouncementDto } from './dto/create-announcement.dto';
import { UpdateAnnouncementDto } from './dto/update-announcement.dto';
import { AnnouncementRepository } from './announcement.repository';

const ALL_CHANNELS: NotificationChannel[] = [
  NotificationChannel.IN_APP,
  NotificationChannel.SMS,
  NotificationChannel.EMAIL,
  NotificationChannel.PUSH,
];

@Injectable()
export class AnnouncementService {
  constructor(
    private readonly announcementRepository: AnnouncementRepository,
    private readonly prisma: PrismaService,
    private readonly dispatcher: NotificationDispatcherService,
  ) {}

  async findAll(opts: {
    limit?: number;
    offset?: number;
    search?: string;
    sortBy?: string;
    sortOrder?: 'asc' | 'desc';
    dateFrom?: string;
    dateTo?: string;
  }) {
    const { data, total } = await this.announcementRepository.findAll({
      limit: opts.limit,
      offset: opts.offset,
      search: opts.search,
      sortBy: opts.sortBy,
      sortOrder: opts.sortOrder,
      dateFrom: opts.dateFrom,
      dateTo: opts.dateTo,
    });
    const limit = opts.limit ?? 20;
    const offset = opts.offset ?? 0;
    return paginatedResponse(data, total, limit, offset);
  }

  findForCurrentUser(userId: string, limit?: number) {
    return this.announcementRepository.findForUser(userId, limit ?? 20);
  }

  async findById(idOrRef: string) {
    const announcement =
      await this.announcementRepository.findByIdOrReferenceId(idOrRef);
    if (!announcement)
      throw new NotFoundException(`Announcement ${idOrRef} not found`);
    return announcement;
  }

  async create(dto: CreateAnnouncementDto, publisherId: string) {
    const referenceId = await generateReferenceId(
      this.prisma.client,
      'announcement',
      'ANN',
    );
    const announcement = await this.announcementRepository.create({
      ...dto,
      referenceId,
      publisherId,
    } as Record<string, unknown>);

    // Notify all active users across all channels (fire-and-forget)
    void this.notifyAllUsersExceptPublisher(
      publisherId,
      announcement.id,
      dto.title,
      dto.content,
    );

    return announcement;
  }

  private async notifyAllUsersExceptPublisher(
    senderId: string,
    announcementId: string,
    title: string,
    content: string,
  ): Promise<void> {
    const members = await this.prisma.client.user.findMany({
      where: {
        deletedAt: null,
        authorityBundle: {
          name: { in: ['TRAINEE', 'TRAINER', 'THEORY_TEACHER'] },
        },
      },
      select: { id: true },
    });

    const recipientIds = members
      .map((m) => m.id)
      .filter((id) => id !== senderId);

    await this.dispatcher.dispatchMany(recipientIds, {
      senderId,
      title: `New Announcement: ${title}`,
      content,
      html: `<p><strong>${title}</strong></p><p>${content}</p>`,
      entityType: 'ANNOUNCEMENT',
      entityId: announcementId,
      channels: ALL_CHANNELS,
    });
  }

  async update(idOrRef: string, dto: UpdateAnnouncementDto) {
    const announcement = await this.findById(idOrRef);
    return this.announcementRepository.update(
      announcement.id,
      dto as Record<string, unknown>,
    );
  }

  async remove(idOrRef: string) {
    const announcement = await this.findById(idOrRef);
    return this.announcementRepository.softDelete(announcement.id);
  }

  // ── Read tracking ─────────────────────────────────────────────────────────

  async markAsRead(idOrRef: string, userId: string) {
    const announcement = await this.findById(idOrRef);
    return this.announcementRepository.markAsRead(announcement.id, userId);
  }

  async getReads(idOrRef: string) {
    const announcement = await this.findById(idOrRef);
    return this.announcementRepository.getReads(announcement.id);
  }

  getUnreadCount(userId: string) {
    return this.announcementRepository.getUnreadCount(userId);
  }
}
