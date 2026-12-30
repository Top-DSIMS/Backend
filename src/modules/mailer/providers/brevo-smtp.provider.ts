import nodemailer from 'nodemailer';
import { Injectable } from '@nestjs/common';
import { Env } from '../../../utils/env';
import { MailPayload, MailerProvider } from '../mailer.types';

@Injectable()
export class BrevoSmtpProvider implements MailerProvider {
  private readonly transport = nodemailer.createTransport({
    host: Env.brevoSmtpHost,
    port: Env.brevoSmtpPort,
    secure: false,
    auth: {
      user: Env.brevoSmtpUsername,
      pass: Env.brevoSmtpPassword,
    },
  });

  async send(payload: MailPayload): Promise<void> {
    await this.transport.sendMail({
      from: `${Env.brevoSmtpSenderName} <${Env.brevoSmtpSenderEmail}>`,
      to: payload.to,
      subject: payload.subject,
      html: payload.html,
      text: payload.text,
      attachments: payload.attachments?.map((file) => ({
        filename: file.filename,
        content: file.content,
        contentType: file.contentType,
      })),
    });
  }
}
