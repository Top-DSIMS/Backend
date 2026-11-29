import { Body, Controller, Get, Patch, UseGuards } from '@nestjs/common';
import { RequirePermission } from '../../common/decorators/require-permission.decorator';
import { PermissionGuard } from '../../common/guards/permission.guard';
import { Audit } from '../../common/interceptors/audit-log.interceptor';
import {
  ApiBearerAuth,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { ApiStandardAuthResponses } from '../../common/swagger/standard-api-responses.decorator';
import { UpdateSystemSettingsDto } from './dto/update-system-settings.dto';
import { SystemSettingsService } from './system-settings.service';

@ApiTags('System Settings')
@ApiBearerAuth('access-token')
@ApiStandardAuthResponses()
@UseGuards(PermissionGuard)
@Controller('system-settings')
export class SystemSettingsController {
  constructor(private readonly systemSettingsService: SystemSettingsService) {}

  @Get()
  @ApiOperation({ summary: 'Get current system settings (singleton)' })
  @ApiOkResponse({ description: 'SystemSettings record' })
  @RequirePermission({ resource: 'system:settings', action: 'read' })
  get() {
    return this.systemSettingsService.get();
  }

  @Patch()
  @Audit({ action: 'UPDATE', entityType: 'SystemSettings' })
  @ApiOperation({
    summary: 'Update system settings (maintenance mode, registration, etc.)',
  })
  @ApiOkResponse({ description: 'Updated SystemSettings record' })
  @RequirePermission({ resource: 'system:settings', action: 'update' })
  update(@Body() dto: UpdateSystemSettingsDto) {
    return this.systemSettingsService.update(dto);
  }
}
