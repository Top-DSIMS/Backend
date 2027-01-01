import * as nodemailer from 'nodemailer';
import type { Transporter } from 'nodemailer';
import { Env } from '../../../utils/env';
import {
  MailerNotConfiguredError,
  MailPayload,
  MailerProvider,
} from '../mailer.types';

export interface SmtpSettings {
  host: string;
  port: number;
  user: string;
  pass: string;
}

/** Shared SMTP delivery; concrete providers only supply their settings. */
export abstract class SmtpProvider implements MailerProvider {
  private transport: Transporter | null = null;

  protected abstract settings(): SmtpSettings;

  isConfigured(): boolean {
    const { host, user, pass } = this.settings();
    return Boolean(host && user && pass && Env.mailSenderEmail);
  }

  async send(payload: MailPayload): Promise<void> {
    if (!this.isConfigured()) throw new MailerNotConfiguredError();
    await this.getTransport().sendMail({
      from: { name: Env.mailSenderName, address: Env.mailSenderEmail },
      to: payload.to,
      subject: payload.subject,
      html: payload.html,
      text: payload.text,
      attachments: payload.attachments,
    });
  }

  private getTransport(): Transporter {
    if (!this.transport) {
      const { host, port, user, pass } = this.settings();
      this.transport = nodemailer.createTransport({
        host,
        port,
        secure: port === 465,
        auth: { user, pass },
        connectionTimeout: 10_000,
        greetingTimeout: 10_000,
        socketTimeout: 20_000,
      });
    }
    return this.transport;
  }
}
