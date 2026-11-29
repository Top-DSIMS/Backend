import {
  Body,
  Controller,
  Get,
  Headers,
  Logger,
  Post,
  Query,
  Req,
} from '@nestjs/common';
import {
  ApiBody,
  ApiHeader,
  ApiOkResponse,
  ApiOperation,
  ApiQuery,
  ApiTags,
} from '@nestjs/swagger';
import { Public } from '../../../common/decorators/public.decorator';
import { Env } from '../../../utils/env';
import type { FastifyRequest } from 'fastify';
import { resolveChapaPaymentWebhookSecurity } from './chapa-webhook-security.util';
import { FinancialWebhookService } from './financial-webhook.service';
import { WebhookEventService } from './webhook-event.service';
import { FinancialSettingsService } from '../financial-settings/financial-settings.service';
import { ChapaTrxWebhookDto } from './dto/chapa-trx-webhook.dto';
import { ChapaVerifyOtpDto } from './dto/chapa-verify-otp.dto';

@ApiTags('Financial — Webhooks (public)')
@Controller('financial/webhooks')
export class FinancialWebhooksController {
  private readonly logger = new Logger(FinancialWebhooksController.name);

  constructor(
    private readonly hooks: FinancialWebhookService,
    private readonly webhookEvents: WebhookEventService,
    private readonly settings: FinancialSettingsService,
  ) {}

  @Public()
  @Get('chapa/callback')
  @ApiOperation({ summary: 'Chapa return URL / callback (GET)' })
  @ApiQuery({
    name: 'trx_ref',
    required: false,
    description: 'Chapa transaction reference',
  })
  @ApiOkResponse({ description: 'Acknowledgement { ok: true }' })
  async chapaCallbackGet(@Query('trx_ref') trxRef?: string) {
    if (trxRef) await this.hooks.handleChapaTrxRef(trxRef);
    return { ok: true };
  }

  @Public()
  @Post('chapa/webhook')
  @ApiOperation({
    summary: 'Chapa webhook (POST body trx_ref)',
    description:
      'When CHAPA_WEBHOOK_SECRET is set, `Chapa-Signature` must be hex HMAC-SHA256 of the raw JSON body (same as transfer approval). In production, the secret is required.',
  })
  @ApiHeader({
    name: 'Chapa-Signature',
    required: false,
    description:
      'HMAC-SHA256 hex of raw body when CHAPA_WEBHOOK_SECRET is configured',
  })
  @ApiBody({ type: ChapaTrxWebhookDto })
  @ApiOkResponse({ description: 'Processing result { ok: boolean, error? }' })
  async chapaWebhookPost(
    @Req() req: FastifyRequest,
    @Body() body: ChapaTrxWebhookDto,
    @Headers('chapa-signature') chapaSignature?: string,
  ) {
    return this.chapaWebhookCore(req, body, chapaSignature);
  }

  @Public()
  @Post('chapa')
  @ApiOperation({
    summary: 'Alias for Chapa webhook (POST body trx_ref)',
    description:
      'Same signature rules as POST /financial/webhooks/chapa/webhook.',
  })
  @ApiHeader({
    name: 'Chapa-Signature',
    required: false,
    description:
      'HMAC-SHA256 hex of raw body when CHAPA_WEBHOOK_SECRET is configured',
  })
  @ApiBody({ type: ChapaTrxWebhookDto })
  @ApiOkResponse({ description: 'Processing result { ok: boolean, error? }' })
  async chapaWebhookRoot(
    @Req() req: FastifyRequest,
    @Body() body: ChapaTrxWebhookDto,
    @Headers('chapa-signature') chapaSignature?: string,
  ) {
    return this.chapaWebhookCore(req, body, chapaSignature);
  }

  private async chapaWebhookCore(
    req: FastifyRequest,
    body: ChapaTrxWebhookDto,
    chapaSignature: string | undefined,
  ): Promise<{ ok: boolean; error?: string }> {
    const trxRef = body?.trx_ref;
    if (!trxRef) return { ok: false, error: 'missing trx_ref' };
    const raw =
      (req as { rawBody?: Buffer }).rawBody?.toString('utf8') ??
      JSON.stringify(body ?? {});
    const security = resolveChapaPaymentWebhookSecurity({
      rawBody: raw,
      headerSig: chapaSignature,
      webhookSecret: Env.chapaWebhookSecret,
      nodeEnv: Env.nodeEnv,
      warn: (m) => this.logger.warn(m),
    });
    if (!security.allowHandler) {
      return { ok: false, error: 'invalid or missing webhook signature' };
    }
    const s = await this.settings.get();
    await this.webhookEvents.executeWithRetry({
      providerSlug: 'chapa',
      externalEventId: trxRef,
      payload: body,
      signatureValid: security.signatureValid,
      maxRetries: s.webhookMaxRetries,
      handler: () => this.hooks.handleChapaTrxRef(trxRef),
    });
    return { ok: true };
  }

  @Public()
  @Post('chapa/transfer-approval')
  @ApiOperation({
    summary: 'Chapa transfer approval webhook',
    description:
      'When CHAPA_WEBHOOK_SECRET is set, `Chapa-Signature` must be hex HMAC-SHA256 of the raw JSON body.',
  })
  @ApiHeader({
    name: 'Chapa-Signature',
    required: false,
    description: 'HMAC-SHA256 hex of raw body when secret is configured',
  })
  @ApiBody({
    schema: { type: 'object', description: 'Raw Chapa transfer approval JSON' },
  })
  @ApiOkResponse({ description: 'Handler result from Chapa transfer approval' })
  async chapaTransferApproval(
    @Req() req: FastifyRequest,
    @Headers('chapa-signature') signature: string | undefined,
    @Body() body: unknown,
  ) {
    const raw =
      (req as { rawBody?: Buffer }).rawBody?.toString('utf8') ??
      JSON.stringify(body ?? {});
    return this.hooks.handleChapaTransferApproval(raw, signature, body);
  }

  @Public()
  @Post('chapa/verify-otp')
  @ApiOperation({
    summary: 'Chapa transfer OTP verification',
    description:
      'Body: { transfer_reference | trx_ref, otp }. Validates format; extend ChapaService for live API.',
  })
  @ApiBody({ type: ChapaVerifyOtpDto })
  @ApiOkResponse({ description: 'OTP verification handler result' })
  chapaVerifyOtp(@Body() dto: ChapaVerifyOtpDto) {
    return this.hooks.handleChapaVerifyOtp(dto);
  }

  @Public()
  @Post('stripe')
  @ApiOperation({ summary: 'Stripe webhook' })
  @ApiHeader({
    name: 'Stripe-Signature',
    required: false,
    description: 'Stripe signing header for webhook verification',
  })
  @ApiOkResponse({ description: '{ received: true }' })
  async stripe(
    @Req() req: FastifyRequest,
    @Headers('stripe-signature') signature?: string,
  ) {
    const raw =
      (req as { rawBody?: Buffer }).rawBody ??
      Buffer.from(JSON.stringify(req.body ?? {}));
    await this.hooks.handleStripeWebhook(raw, signature);
    return { received: true };
  }
}
