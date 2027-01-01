import { Injectable } from '@nestjs/common';
import { maskEmail } from '../../../common/utils/mask-email.util';
import { LoggerService } from '../../../logger/logger.service';
import { MailerService } from '../../mailer/mailer.service';

export interface SendEmailOptions {
  to: string | string[];
  subject: string;
  html: string;
  text?: string;
}

/** Notification emails, sent through the provider chosen by `MAILER_PROVIDER`. */
@Injectable()
export class EmailService {
  private readonly context = EmailService.name;

  constructor(
    private readonly mailer: MailerService,
    private readonly logger: LoggerService,
  ) {}

  isConfigured(): boolean {
    return this.mailer.isConfigured();
  }

  async send(options: SendEmailOptions): Promise<void> {
    const recipients = [options.to].flat().map(maskEmail).join(', ');
    try {
      await this.mailer.send(options);
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      this.logger.error(
        `Email to ${recipients} failed: ${message}`,
        undefined,
        this.context,
      );
      throw new Error(`Email send failed: ${message}`);
    }
    this.logger.log(`Email accepted for ${recipients}`, this.context);
  }
}
