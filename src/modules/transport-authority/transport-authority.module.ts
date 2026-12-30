import { Module } from '@nestjs/common';
import { PermissionModule } from '../permission/permission.module';
import { MailerModule } from '../mailer/mailer.module';
import { NotificationModule } from '../notification/notification.module';
import { OpsNotifyService } from '../operations/ops-notify.service';
import { TransportAuthorityController } from './transport-authority.controller';
import { TransportAuthorityRepository } from './transport-authority.repository';
import { TransportAuthorityService } from './transport-authority.service';

@Module({
  imports: [PermissionModule, MailerModule, NotificationModule],
  controllers: [TransportAuthorityController],
  providers: [
    TransportAuthorityService,
    TransportAuthorityRepository,
    OpsNotifyService,
  ],
  exports: [TransportAuthorityService],
})
export class TransportAuthorityModule {}
