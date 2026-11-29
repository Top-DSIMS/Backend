import { Global, Module } from '@nestjs/common';
import { AfroSmsService } from './sms/afro-sms.service';
import { BrevoEmailService } from './email/brevo-email.service';
import { FcmPushService } from './push/fcm-push.service';
import { NotificationSenderService } from './notification-sender.service';

@Global()
@Module({
  providers: [
    AfroSmsService,
    BrevoEmailService,
    FcmPushService,
    NotificationSenderService,
  ],
  exports: [NotificationSenderService, FcmPushService],
})
export class NotificationSenderModule {}
