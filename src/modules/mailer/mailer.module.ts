import { Global, Module } from '@nestjs/common';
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
        const provider = (process.env.MAILER_PROVIDER ?? 'brevo').toLowerCase();
        if (provider === 'ses') return ses;
        if (provider === 'sendgrid') return sendgrid;
        return brevo;
      },
    },
    MailerService,
  ],
  exports: [MailerService],
})
export class MailerModule {}
