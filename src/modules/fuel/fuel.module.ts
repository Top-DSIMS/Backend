import { Module } from '@nestjs/common';
import { NotificationModule } from '../notification/notification.module';
import { PermissionModule } from '../permission/permission.module';
import { OpsNotifyService } from '../operations/ops-notify.service';
import { FuelController } from './fuel.controller';
import { FuelService } from './fuel.service';

@Module({
  imports: [PermissionModule, NotificationModule],
  controllers: [FuelController],
  providers: [FuelService, OpsNotifyService],
  exports: [FuelService],
})
export class FuelModule {}
