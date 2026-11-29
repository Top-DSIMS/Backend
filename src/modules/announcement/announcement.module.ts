import { Module } from '@nestjs/common';
import { PermissionModule } from '../permission/permission.module';
import { AnnouncementController } from './announcement.controller';
import { AnnouncementRepository } from './announcement.repository';
import { AnnouncementService } from './announcement.service';
import { NotificationModule } from '../notification/notification.module';

@Module({
  imports: [NotificationModule, PermissionModule],
  controllers: [AnnouncementController],
  providers: [AnnouncementService, AnnouncementRepository],
  exports: [AnnouncementService],
})
export class AnnouncementModule {}
