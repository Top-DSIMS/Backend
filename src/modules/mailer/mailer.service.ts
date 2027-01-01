import { Inject, Injectable } from '@nestjs/common';
import { MailPayload, MailerProvider } from './mailer.types';

export const MAILER_PROVIDER = 'MAILER_PROVIDER';

@Injectable()
export class MailerService {
  constructor(
    @Inject(MAILER_PROVIDER) private readonly provider: MailerProvider,
  ) {}

  isConfigured(): boolean {
    return this.provider.isConfigured();
  }

  /** Resolves only when the provider accepted the message; otherwise throws. */
  send(payload: MailPayload): Promise<void> {
    return this.provider.send(payload);
  }
}
