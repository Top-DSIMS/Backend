import { Module } from '@nestjs/common';
import { NotificationModule } from '../notification/notification.module';
import { PermissionModule } from '../permission/permission.module';
import { OpsNotifyService } from '../operations/ops-notify.service';
import { MaintenanceController } from './maintenance.controller';
import { MaintenanceService } from './maintenance.service';

@Module({
  imports: [PermissionModule, NotificationModule],
  controllers: [MaintenanceController],
  providers: [MaintenanceService, OpsNotifyService],
  exports: [MaintenanceService],
})
export class MaintenanceModule {}
