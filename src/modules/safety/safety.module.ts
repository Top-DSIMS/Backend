import { Module } from '@nestjs/common';
import { NotificationModule } from '../notification/notification.module';
import { PermissionModule } from '../permission/permission.module';
import { OpsNotifyService } from '../operations/ops-notify.service';
import { SafetyController } from './safety.controller';
import { SafetyService } from './safety.service';

@Module({
  imports: [PermissionModule, NotificationModule],
  controllers: [SafetyController],
  providers: [SafetyService, OpsNotifyService],
  exports: [SafetyService],
})
export class SafetyModule {}
