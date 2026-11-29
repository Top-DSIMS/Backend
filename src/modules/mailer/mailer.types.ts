export interface MailPayload {
  to: string;
  subject: string;
  html: string;
  text?: string;
}

export interface MailerProvider {
  send(payload: MailPayload): Promise<void>;
}
