export interface MailAttachment {
  filename: string;
  content: Buffer | string;
  contentType?: string;
}

export interface MailPayload {
  to: string | string[];
  subject: string;
  html: string;
  text?: string;
  attachments?: MailAttachment[];
}

export interface MailerProvider {
  /** True when every credential the provider needs is present. */
  isConfigured(): boolean;
  /**
   * Resolves only once the provider has accepted the message.
   * @throws MailerNotConfiguredError when credentials are missing
   */
  send(payload: MailPayload): Promise<void>;
}

/** Raised instead of silently dropping mail when no provider is set up. */
export class MailerNotConfiguredError extends Error {
  constructor() {
    super('Email delivery is not configured');
    this.name = 'MailerNotConfiguredError';
  }
}
