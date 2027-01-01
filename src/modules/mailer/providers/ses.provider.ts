import { Injectable } from '@nestjs/common';
import { Env } from '../../../utils/env';
import { SmtpProvider, SmtpSettings } from './smtp.provider';

/** Amazon SES SMTP interface (SMTP credentials, not IAM access keys). */
@Injectable()
export class SesProvider extends SmtpProvider {
  protected settings(): SmtpSettings {
    return {
      host: Env.sesSmtpHost,
      port: 587,
      user: Env.sesSmtpUsername,
      pass: Env.sesSmtpPassword,
    };
  }
}
