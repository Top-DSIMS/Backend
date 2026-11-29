import { Injectable, OnModuleInit } from '@nestjs/common';
import * as nodemailer from 'nodemailer';
import type { Transporter } from 'nodemailer';
import { LoggerService } from '../../../logger/logger.service';
import { Env } from '../../../utils/env';

export interface SendEmailOptions {
  to: string | string[];
  subject: string;
  html: string;
  text?: string;
}

@Injectable()
export class BrevoEmailService implements OnModuleInit {
  private readonly context = BrevoEmailService.name;
  private transporter: Transporter;

  constructor(private readonly logger: LoggerService) {}

  onModuleInit(): void {
    this.transporter = nodemailer.createTransport({
      host: Env.brevoSmtpHost,
      port: Env.brevoSmtpPort,
      secure: false,
      auth: {
        user: Env.brevoSmtpUsername,
        pass: Env.brevoSmtpPassword,
      },
    });
  }

  async send(options: SendEmailOptions): Promise<void> {
    const { to, subject, html, text } = options;
    const recipients = Array.isArray(to) ? to.join(', ') : to;

    try {
      const info = await this.transporter.sendMail({
        from: `"${Env.brevoSmtpSenderName}" <${Env.brevoSmtpSenderEmail}>`,
        to: recipients,
        subject,
        html,
        ...(text ? { text } : {}),
      });

      this.logger.log(
        `Email sent to ${recipients} — messageId: ${info.messageId}`,
        this.context,
      );
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Unknown error sending email';
      this.logger.error(
        `Brevo email send failed to ${recipients}: ${message}`,
        undefined,
        this.context,
      );
      throw new Error(`Brevo email send failed: ${message}`);
    }
  }
}
