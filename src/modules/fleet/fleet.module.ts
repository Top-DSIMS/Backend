import { Module } from '@nestjs/common';
import { NotificationModule } from '../notification/notification.module';
import { PermissionModule } from '../permission/permission.module';
import { OpsNotifyService } from '../operations/ops-notify.service';
import { FleetController } from './fleet.controller';
import { FleetService } from './fleet.service';

@Module({
  imports: [PermissionModule, NotificationModule],
  controllers: [FleetController],
  providers: [FleetService, OpsNotifyService],
  exports: [FleetService],
})
export class FleetModule {}
