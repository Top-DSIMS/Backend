import { Controller, Get, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { RequirePermission } from '../../../common/decorators/require-permission.decorator';
import { PermissionGuard } from '../../../common/guards/permission.guard';
import { ApiStandardAuthResponses } from '../../../common/swagger/standard-api-responses.decorator';
import { WebhookEventService } from './webhook-event.service';
import { FinancialSettingsService } from '../financial-settings/financial-settings.service';

@ApiTags('Financial — Webhooks (admin ops)')
@ApiBearerAuth('access-token')
@ApiStandardAuthResponses()
@UseGuards(PermissionGuard)
@Controller('admin/financial/webhooks')
export class AdminWebhookController {
  constructor(
    private readonly webhookEvents: WebhookEventService,
    private readonly settings: FinancialSettingsService,
  ) {}

  @Post('process-retries')
  @ApiOperation({ summary: 'Scan pending webhook retries (stub)' })
  @RequirePermission({ resource: 'finance:webhooks', action: 'update' })
  async processRetries() {
    const s = await this.settings.get();
    return this.webhookEvents.processPendingRetries(
      'chapa',
      s.webhookMaxRetries,
    );
  }

  @Get('retry-stats')
  @ApiOperation({ summary: 'Webhook retry stats (stub)' })
  @RequirePermission({ resource: 'finance:webhooks', action: 'read' })
  retryStats() {
    return { pending: 0, failed: 0 };
  }
}
