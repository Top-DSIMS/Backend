import { LoggerService } from '../logger/logger.service';
import { MailerService } from '../modules/mailer/mailer.service';
import { Env } from '../utils/env';
import type { SendPasswordResetEmail } from './auth.config';

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/** Returns a reset-email sender, or undefined when email cannot be delivered. */
export function passwordResetMailer(
  mailer: MailerService,
  logger: LoggerService,
): SendPasswordResetEmail | undefined {
  if (!mailer.isConfigured()) return undefined;
  return ({ email, name, url }) => {
    mailer
      .send({
        to: email,
        subject: `Reset your ${Env.mailSenderName} password`,
        text: `Hello ${name},\n\nUse this link to choose a new password. It expires in 30 minutes and works once:\n${url}\n\nIf you did not ask for this, ignore this email; your password is unchanged.`,
        html: `<p>Hello ${escapeHtml(name)},</p><p><a href="${escapeHtml(url)}">Choose a new password</a>. The link expires in 30 minutes and works once.</p><p>If you did not ask for this, ignore this email; your password is unchanged.</p>`,
      })
      .catch((err: unknown) =>
        logger.error(
          `Password reset email failed: ${err instanceof Error ? err.message : String(err)}`,
          undefined,
          'PasswordReset',
        ),
      );
  };
}
