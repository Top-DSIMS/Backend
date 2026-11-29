import { Module } from '@nestjs/common';
import { PermissionModule } from '../permission/permission.module';
import { NotificationController } from './notification.controller';
import { NotificationRepository } from './notification.repository';
import { NotificationService } from './notification.service';
import { NotificationDispatcherService } from './notification-dispatcher.service';

@Module({
  imports: [PermissionModule],
  controllers: [NotificationController],
  providers: [
    NotificationService,
    NotificationRepository,
    NotificationDispatcherService,
  ],
  exports: [NotificationService, NotificationDispatcherService],
})
export class NotificationModule {}
