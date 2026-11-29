import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import axios, { AxiosError } from 'axios';
import { Env } from '../../../../utils/env';

export type ChapaInitializeResult = {
  checkoutUrl: string;
  txRef: string;
  raw: unknown;
};

@Injectable()
export class ChapaService {
  private readonly logger = new Logger(ChapaService.name);
  private readonly baseUrl = 'https://api.chapa.co/v1';

  async initializeTransaction(params: {
    amount: string;
    currency: string;
    email: string;
    firstName?: string;
    lastName?: string;
    txRef: string;
    callbackUrl: string;
    returnUrl?: string;
    customization?: { title?: string; description?: string };
  }): Promise<ChapaInitializeResult> {
    const key = Env.chapaSecretKey;
    if (!key) {
      throw new Error('CHAPA_SECRET_KEY is not configured');
    }
    const url = `${this.baseUrl}/transaction/initialize`;
    try {
      const { data } = await axios.post(
        url,
        {
          amount: params.amount,
          currency: params.currency,
          email: params.email,
          first_name: params.firstName ?? 'Customer',
          last_name: params.lastName ?? 'User',
          tx_ref: params.txRef,
          callback_url: params.callbackUrl,
          return_url: params.returnUrl,
          customization: params.customization,
        },
        {
          headers: {
            Authorization: `Bearer ${key}`,
            'Content-Type': 'application/json',
          },
        },
      );
      const body = data as {
        status?: string;
        message?: string;
        data?: { checkout_url?: string; tx_ref?: string };
      };
      if (body.status !== 'success' || !body.data?.checkout_url) {
        this.logger.warn(`Chapa init unexpected: ${JSON.stringify(body)}`);
        throw new Error(body.message ?? 'Chapa initialization failed');
      }
      return {
        checkoutUrl: body.data.checkout_url,
        txRef: body.data.tx_ref ?? params.txRef,
        raw: body,
      };
    } catch (e) {
      const err = e as AxiosError;
      this.logger.error(
        `Chapa initialize failed: ${err.message} ${JSON.stringify(err.response?.data)}`,
      );
      throw e;
    }
  }

  async verifyTransaction(txRef: string): Promise<{
    status: string;
    amount?: string;
    currency?: string;
    charge?: string;
    raw: unknown;
  }> {
    const key = Env.chapaSecretKey;
    if (!key) throw new Error('CHAPA_SECRET_KEY is not configured');
    const url = `${this.baseUrl}/transaction/verify/${encodeURIComponent(txRef)}`;
    const { data } = await axios.get(url, {
      headers: { Authorization: `Bearer ${key}` },
    });
    const body = data as {
      status?: string;
      data?: {
        status?: string;
        amount?: string;
        currency?: string;
        charge?: string;
      };
    };
    return {
      status: body.data?.status ?? body.status ?? 'unknown',
      amount: body.data?.amount,
      currency: body.data?.currency,
      charge: body.data?.charge,
      raw: body,
    };
  }

  async listBanks(): Promise<unknown> {
    const key = Env.chapaSecretKey;
    if (!key) throw new Error('CHAPA_SECRET_KEY is not configured');
    const { data } = await axios.get(`${this.baseUrl}/banks`, {
      headers: { Authorization: `Bearer ${key}` },
    });
    return data;
  }

  /**
   * Chapa transfer OTP confirmation. Wire to the official Chapa transfer API when
   * your product uses server-side OTP; until then this validates input only.
   */
  verifyTransferOtp(transferRef: string, otp: string): { ok: boolean } {
    const ref = transferRef?.trim();
    const code = otp?.trim();
    if (!ref || !code) {
      throw new BadRequestException('transfer_reference and otp are required');
    }
    if (code.length < 4) {
      throw new BadRequestException('Invalid OTP');
    }
    return { ok: true };
  }
}
