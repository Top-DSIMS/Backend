import { Injectable } from '@nestjs/common';
import StripeSdk from 'stripe';
import { Env } from '../../../../utils/env';

@Injectable()
export class StripePaymentService {
  private client() {
    const key = Env.stripeSecretKey;
    if (!key) throw new Error('STRIPE_SECRET_KEY is not configured');
    return new StripeSdk(key);
  }

  async createPaymentIntent(params: {
    amountMinorUnits: number;
    currency: string;
    metadata?: Record<string, string>;
    idempotencyKey?: string;
  }): Promise<{ clientSecret: string | null; paymentIntentId: string }> {
    const stripe = this.client();
    const pi = await stripe.paymentIntents.create(
      {
        amount: params.amountMinorUnits,
        currency: params.currency.toLowerCase(),
        automatic_payment_methods: { enabled: true },
        metadata: params.metadata,
      },
      params.idempotencyKey
        ? { idempotencyKey: params.idempotencyKey }
        : undefined,
    );
    return {
      clientSecret: pi.client_secret,
      paymentIntentId: pi.id,
    };
  }

  async retrievePaymentIntent(id: string) {
    return this.client().paymentIntents.retrieve(id);
  }

  constructWebhookEvent(payload: string | Buffer, signature: string) {
    const secret = Env.stripeWebhookSecret;
    if (!secret || Env.stripeWebhookSkipVerify) {
      return JSON.parse(
        typeof payload === 'string' ? payload : payload.toString('utf8'),
      ) as {
        type: string;
        data: { object: { metadata?: Record<string, string> } };
      };
    }
    return this.client().webhooks.constructEvent(
      payload,
      signature,
      secret,
    ) as {
      type: string;
      data: { object: { metadata?: Record<string, string> } };
    };
  }
}
