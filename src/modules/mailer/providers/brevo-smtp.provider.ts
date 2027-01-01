import { Injectable } from '@nestjs/common';
import { Env } from '../../../utils/env';
import { SmtpProvider, SmtpSettings } from './smtp.provider';

@Injectable()
export class BrevoSmtpProvider extends SmtpProvider {
  protected settings(): SmtpSettings {
    return {
      host: Env.brevoSmtpHost,
      port: Env.brevoSmtpPort,
      user: Env.brevoSmtpUsername,
      pass: Env.brevoSmtpPassword,
    };
  }
}
