import { Body, Controller, Get, Patch, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { RequirePermission } from '../../../common/decorators/require-permission.decorator';
import { PermissionGuard } from '../../../common/guards/permission.guard';
import { ApiStandardAuthResponses } from '../../../common/swagger/standard-api-responses.decorator';
import { Audit } from '../../../common/interceptors/audit-log.interceptor';
import { UpdateFinancialSettingsDto } from './dto/update-financial-settings.dto';
import { FinancialSettingsService } from './financial-settings.service';

@ApiTags('Financial — Settings')
@ApiBearerAuth('access-token')
@ApiStandardAuthResponses()
@UseGuards(PermissionGuard)
@Controller('financial/settings')
export class FinancialSettingsController {
  constructor(private readonly svc: FinancialSettingsService) {}

  @Get()
  @ApiOperation({ summary: 'Get financial settings singleton' })
  @ApiOkResponse()
  @RequirePermission({ resource: 'finance:settings', action: 'read' })
  get() {
    return this.svc.get();
  }

  @Patch()
  @Audit({ action: 'UPDATE', entityType: 'FinancialSettings' })
  @ApiOperation({ summary: 'Update financial settings' })
  @ApiOkResponse()
  @RequirePermission({ resource: 'finance:settings', action: 'update' })
  update(@Body() dto: UpdateFinancialSettingsDto) {
    return this.svc.update(dto);
  }
}
