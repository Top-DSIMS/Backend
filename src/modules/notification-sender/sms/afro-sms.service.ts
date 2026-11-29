import { Injectable } from '@nestjs/common';
import { LoggerService } from '../../../logger/logger.service';
import { Env } from '../../../utils/env';

const AFRO_SMS_API_URL = 'https://api.afromessage.com/api/send';

@Injectable()
export class AfroSmsService {
  private readonly context = AfroSmsService.name;

  constructor(private readonly logger: LoggerService) {}

  async send(to: string, message: string): Promise<void> {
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

    if (!response.ok) {
      let body = '';
      try {
        body = await response.text();
      } catch {
        // ignore body parse errors
      }
      this.logger.error(
        `AfroSMS returned ${response.status}: ${body}`,
        undefined,
        this.context,
      );
      throw new Error(`AfroSMS send failed with status ${response.status}`);
    }

    this.logger.log(
      `SMS sent to ${to} via AfroSMS (status ${response.status})`,
      this.context,
    );
  }
}
