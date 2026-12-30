import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import {
  NotificationChannel,
  NotificationDispatcherService,
} from '../notification/notification-dispatcher.service';

@Injectable()
export class OpsNotifyService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly dispatcher: NotificationDispatcherService,
  ) {}

  async notifyUser(
    recipientId: string,
    title: string,
    content: string,
    entityType: string,
    entityId: string,
    senderId?: string,
  ) {
    try {
      await this.dispatcher.dispatch({
        recipientId,
        senderId,
        title,
        content,
        entityType,
        entityId,
        channels: [NotificationChannel.IN_APP, NotificationChannel.EMAIL],
      });
    } catch {
      // Notification delivery must not roll back the operational write.
    }
  }

  async notifyMany(
    recipientIds: string[],
    title: string,
    content: string,
    entityType: string,
    entityId: string,
    senderId?: string,
  ) {
    const unique = [...new Set(recipientIds.filter(Boolean))];
    await Promise.all(
      unique.map((id) =>
        this.notifyUser(id, title, content, entityType, entityId, senderId),
      ),
    );
  }

  async userIdsByBundle(bundleNames: string[]) {
    const users = await this.prisma.client.user.findMany({
      where: {
        deletedAt: null,
        authorityBundle: { name: { in: bundleNames } },
      },
      select: { id: true },
    });
    return users.map((u) => u.id);
  }

  async registrarAndManagementIds() {
    return this.userIdsByBundle([
      'REGISTRAR',
      'MANAGEMENT',
      'PLATFORM_ADMIN',
      'SUPER_ADMIN',
    ]);
  }

  async alreadyNotifiedToday(
    recipientId: string,
    title: string,
    entityId: string,
  ) {
    const start = new Date();
    start.setHours(0, 0, 0, 0);
    const existing = await this.prisma.client.notification.findFirst({
      where: {
        recipientId,
        title,
        entityId,
        createdAt: { gte: start },
      },
      select: { id: true },
    });
    return Boolean(existing);
  }

  async notifyVehicleUnavailable(
    vehicleId: string,
    plateNo: string,
    reason: string,
  ) {
    const sessions = await this.prisma.client.trainingSession.findMany({
      where: {
        vehicleId,
        startAt: { gte: new Date() },
        status: { in: ['SCHEDULED', 'CHECKED_IN'] },
      },
      select: {
        id: true,
        referenceId: true,
        traineeUserId: true,
        trainerUserId: true,
      },
    });
    const recipients = await this.registrarAndManagementIds();
    for (const session of sessions) {
      const content = `Vehicle ${plateNo} is unavailable (${reason}). Session ${session.referenceId} needs a replacement vehicle.`;
      await this.notifyMany(
        [session.traineeUserId, session.trainerUserId, ...recipients],
        'Assigned vehicle unavailable',
        content,
        'VEHICLE',
        vehicleId,
      );
    }
    if (!sessions.length) {
      await this.notifyMany(
        recipients,
        'Vehicle unavailable',
        `Vehicle ${plateNo} is unavailable (${reason}).`,
        'VEHICLE',
        vehicleId,
      );
    }
  }
}
