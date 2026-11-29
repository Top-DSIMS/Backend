import { Inject, Injectable } from '@nestjs/common';
import { MailPayload, MailerProvider } from './mailer.types';

export const MAILER_PROVIDER = 'MAILER_PROVIDER';

@Injectable()
export class MailerService {
  constructor(
    @Inject(MAILER_PROVIDER) private readonly provider: MailerProvider,
  ) {}

  send(payload: MailPayload): Promise<void> {
    return this.provider.send(payload);
  }
}
