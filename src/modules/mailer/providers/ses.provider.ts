import { Injectable, Logger } from '@nestjs/common';
import { MailPayload, MailerProvider } from '../mailer.types';

@Injectable()
export class SesProvider implements MailerProvider {
  private readonly logger = new Logger(SesProvider.name);

  async send(payload: MailPayload): Promise<void> {
    this.logger.warn(
      `SES provider is not configured yet. Dropping email to ${payload.to}`,
    );
  }
}
