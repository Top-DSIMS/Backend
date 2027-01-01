import { Global, Module } from '@nestjs/common';
import { Env } from '../../utils/env';
import { MailerService, MAILER_PROVIDER } from './mailer.service';
import { BrevoSmtpProvider } from './providers/brevo-smtp.provider';
import { SendgridProvider } from './providers/sendgrid.provider';
import { SesProvider } from './providers/ses.provider';

@Global()
@Module({
  providers: [
    BrevoSmtpProvider,
    SesProvider,
    SendgridProvider,
    {
      provide: MAILER_PROVIDER,
      inject: [BrevoSmtpProvider, SesProvider, SendgridProvider],
      useFactory: (
        brevo: BrevoSmtpProvider,
        ses: SesProvider,
        sendgrid: SendgridProvider,
      ) => {
        return { brevo, ses, sendgrid }[Env.mailerProvider];
      },
    },
    MailerService,
  ],
  exports: [MailerService],
})
export class MailerModule {}
