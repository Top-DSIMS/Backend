import { Injectable, Logger } from '@nestjs/common';
import { MailPayload, MailerProvider } from '../mailer.types';

@Injectable()
export class SendgridProvider implements MailerProvider {
  private readonly logger = new Logger(SendgridProvider.name);

  async send(payload: MailPayload): Promise<void> {
    this.logger.warn(
      `SendGrid provider is not configured yet. Dropping email to ${payload.to}`,
    );
  }
}
