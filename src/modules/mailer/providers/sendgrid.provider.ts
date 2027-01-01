import { Injectable } from '@nestjs/common';
import { Env } from '../../../utils/env';
import { SmtpProvider, SmtpSettings } from './smtp.provider';

/** SendGrid's SMTP relay: the user name is literally `apikey`. */
@Injectable()
export class SendgridProvider extends SmtpProvider {
  protected settings(): SmtpSettings {
    return {
      host: 'smtp.sendgrid.net',
      port: 587,
      user: 'apikey',
      pass: Env.sendgridApiKey,
    };
  }
}
