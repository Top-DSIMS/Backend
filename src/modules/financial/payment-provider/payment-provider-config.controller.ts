import { Body, Controller, Get, Param, Patch, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { RequirePermission } from '../../../common/decorators/require-permission.decorator';
import { PermissionGuard } from '../../../common/guards/permission.guard';
import { ApiStandardAuthResponses } from '../../../common/swagger/standard-api-responses.decorator';
import { Audit } from '../../../common/interceptors/audit-log.interceptor';
import { UpdatePaymentProviderConfigDto } from './dto/update-payment-provider-config.dto';
import { PaymentProviderConfigService } from './payment-provider-config.service';

@ApiTags('Financial — Providers')
@ApiBearerAuth('access-token')
@ApiStandardAuthResponses()
@UseGuards(PermissionGuard)
@Controller('financial/providers')
export class PaymentProviderConfigController {
  constructor(private readonly svc: PaymentProviderConfigService) {}

  @Get()
  @ApiOperation({ summary: 'List payment provider configs' })
  @RequirePermission({ resource: 'finance:providers', action: 'list' })
  list() {
    return this.svc.list();
  }

  @Patch(':slug')
  @Audit({ action: 'UPDATE', entityType: 'PaymentProviderConfig' })
  @ApiOperation({ summary: 'Update provider config' })
  @RequirePermission({ resource: 'finance:providers', action: 'update' })
  update(
    @Param('slug') slug: string,
    @Body() dto: UpdatePaymentProviderConfigDto,
  ) {
    return this.svc.update(slug, dto);
  }
}
