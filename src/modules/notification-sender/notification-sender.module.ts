import { Global, Module } from '@nestjs/common';
import { AfroSmsService } from './sms/afro-sms.service';
import { EmailService } from './email/email.service';
import { FcmPushService } from './push/fcm-push.service';
import { NotificationSenderService } from './notification-sender.service';

@Global()
@Module({
  providers: [
    AfroSmsService,
    EmailService,
    FcmPushService,
    NotificationSenderService,
  ],
  exports: [NotificationSenderService, FcmPushService],
})
export class NotificationSenderModule {}
