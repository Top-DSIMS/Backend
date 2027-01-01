import { Injectable } from '@nestjs/common';
import { LoggerService } from '../../../logger/logger.service';
import { Env } from '../../../utils/env';

const AFRO_SMS_API_URL = 'https://api.afromessage.com/api/send';

@Injectable()
export class AfroSmsService {
  private readonly context = AfroSmsService.name;

  constructor(private readonly logger: LoggerService) {}

  isConfigured(): boolean {
    return Boolean(Env.afroSmsToken);
  }

  async send(to: string, message: string): Promise<void> {
    if (!this.isConfigured()) throw new Error('SMS is not configured');
    const params = new URLSearchParams({
      to,
      message,
      sender: Env.afroSmsSenderName,
    });

    const identifier = Env.afroSmsIdentifier;
    if (identifier) {
      params.set('from', identifier);
    }

    const url = `${AFRO_SMS_API_URL}?${params.toString()}`;

    let response: Response;
    try {
      response = await fetch(url, {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${Env.afroSmsToken}`,
          Accept: 'application/json',
        },
        signal: AbortSignal.timeout(15_000),
      });
    } catch (err) {
      const message_ =
        err instanceof Error ? err.message : 'Network error contacting AfroSMS';
      this.logger.error(
        `AfroSMS request failed: ${message_}`,
        undefined,
        this.context,
      );
      throw new Error(`AfroSMS send failed: ${message_}`);
    }

    const body = await response.text().catch(() => '');
    if (!response.ok) {
      this.logger.error(
        `AfroSMS returned ${response.status}: ${body}`,
        undefined,
        this.context,
      );
      throw new Error(`AfroSMS send failed with status ${response.status}`);
    }

    // AfroMessage answers HTTP 200 for rejected messages too; only
    // `acknowledge: "success"` means the message was accepted.
    let acknowledge: unknown;
    try {
      acknowledge = (JSON.parse(body) as { acknowledge?: unknown }).acknowledge;
    } catch {
      // Not JSON — treated as not acknowledged below.
    }
    if (acknowledge !== 'success') {
      this.logger.error(
        'AfroSMS did not acknowledge the message',
        undefined,
        this.context,
      );
      throw new Error('AfroSMS rejected the message');
    }

    this.logger.log(
      `SMS accepted for ...${to.slice(-4)} via AfroSMS (status ${response.status})`,
      this.context,
    );
  }
}
