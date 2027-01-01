import { Env } from '../../utils/env';
import { BrevoSmtpProvider } from './providers/brevo-smtp.provider';
import { SendgridProvider } from './providers/sendgrid.provider';
import { SesProvider } from './providers/ses.provider';
import type { SmtpProvider, SmtpSettings } from './providers/smtp.provider';

/** Settings of the provider named by MAILER_PROVIDER, or null when incomplete. */
export function activeSmtpSettings(): SmtpSettings | null {
  const providers: Record<string, () => SmtpProvider> = {
    brevo: () => new BrevoSmtpProvider(),
    sendgrid: () => new SendgridProvider(),
    ses: () => new SesProvider(),
  };
  const provider = providers[Env.mailerProvider]();
  return provider.isConfigured() ? provider.settings() : null;
}
