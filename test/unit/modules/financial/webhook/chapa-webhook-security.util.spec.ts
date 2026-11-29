import { createHmac } from 'crypto';
import {
  chapaHmacHexMatches,
  resolveChapaPaymentWebhookSecurity,
  resolveChapaTransferWebhookSecurity,
} from '@/modules/financial/webhook/chapa-webhook-security.util';

describe('chapa-webhook-security.util', () => {
  const secret = 'test-secret';
  const rawBody = '{"trx_ref":"REF-1"}';
  const goodSig = createHmac('sha256', secret)
    .update(rawBody, 'utf8')
    .digest('hex');

  describe('chapaHmacHexMatches', () => {
    it('returns true for matching hex HMAC', () => {
      expect(chapaHmacHexMatches(rawBody, secret, goodSig)).toBe(true);
    });

    it('returns false for wrong signature', () => {
      expect(chapaHmacHexMatches(rawBody, secret, 'deadbeef')).toBe(false);
    });

    it('returns false when header missing', () => {
      expect(chapaHmacHexMatches(rawBody, secret, undefined)).toBe(false);
    });
  });

  describe('resolveChapaPaymentWebhookSecurity', () => {
    it('requires valid HMAC when secret is set', () => {
      const r = resolveChapaPaymentWebhookSecurity({
        rawBody,
        headerSig: goodSig,
        webhookSecret: secret,
        nodeEnv: 'production',
        warn: jest.fn(),
      });
      expect(r).toEqual({ allowHandler: true, signatureValid: true });
    });

    it('rejects bad HMAC when secret is set', () => {
      const r = resolveChapaPaymentWebhookSecurity({
        rawBody,
        headerSig: 'bad',
        webhookSecret: secret,
        nodeEnv: 'production',
        warn: jest.fn(),
      });
      expect(r).toEqual({ allowHandler: false, signatureValid: false });
    });

    it('rejects in production when secret unset', () => {
      const warn = jest.fn();
      const r = resolveChapaPaymentWebhookSecurity({
        rawBody,
        headerSig: undefined,
        webhookSecret: '',
        nodeEnv: 'production',
        warn,
      });
      expect(r).toEqual({ allowHandler: false, signatureValid: false });
      expect(warn).not.toHaveBeenCalled();
    });

    it('allows but marks unverified in development when secret unset', () => {
      const warn = jest.fn();
      const r = resolveChapaPaymentWebhookSecurity({
        rawBody,
        headerSig: undefined,
        webhookSecret: '',
        nodeEnv: 'development',
        warn,
      });
      expect(r).toEqual({ allowHandler: true, signatureValid: false });
      expect(warn).toHaveBeenCalled();
    });
  });

  describe('resolveChapaTransferWebhookSecurity', () => {
    it('returns false in production without secret', () => {
      expect(
        resolveChapaTransferWebhookSecurity({
          rawBody,
          headerSig: undefined,
          webhookSecret: '',
          nodeEnv: 'production',
          warn: jest.fn(),
        }),
      ).toBe(false);
    });

    it('returns true in development without secret after warn', () => {
      const warn = jest.fn();
      expect(
        resolveChapaTransferWebhookSecurity({
          rawBody,
          headerSig: undefined,
          webhookSecret: '',
          nodeEnv: 'development',
          warn,
        }),
      ).toBe(true);
      expect(warn).toHaveBeenCalled();
    });
  });
});
