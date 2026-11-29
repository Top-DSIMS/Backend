import {
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  NotFoundException,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { ApiStandardAuthResponses } from '../../common/swagger/standard-api-responses.decorator';
import { RequirePermission } from '../../common/decorators/require-permission.decorator';
import { PermissionGuard } from '../../common/guards/permission.guard';
import { Public } from '../../common/decorators/public.decorator';
import { Env } from '../../utils/env';
import { StorageConfigService } from './storage-config.service';

@ApiTags('Storage')
@ApiBearerAuth('access-token')
@ApiStandardAuthResponses()
@UseGuards(PermissionGuard)
@Controller('storage')
export class StorageController {
  constructor(private readonly storageConfigService: StorageConfigService) {}

  @Get('info')
  @ApiOperation({ summary: 'Get current storage configuration info' })
  @ApiOkResponse({ description: 'Storage info' })
  @RequirePermission({ resource: 'system:settings', action: 'read' })
  getInfo() {
    const status = this.storageConfigService.getConfigurationStatus();
    const details = status.details as any;
    return {
      storageType: details.storageType,
      isS3Available: this.storageConfigService.isS3Available(),
      isLocalStorageAvailable:
        this.storageConfigService.isLocalStorageAvailable(),
      bucket: details.aws?.bucket ?? null,
      region: details.aws?.region ?? null,
      localPath: details.local?.fullPath ?? null,
    };
  }

  @Get('debug/config')
  @Public()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: '[Debug] Get storage configuration status' })
  @ApiOkResponse({ description: 'Configuration status' })
  getDebugConfig() {
    if (Env.nodeEnv === 'production') {
      throw new NotFoundException();
    }
    return this.storageConfigService.getConfigurationStatus();
  }

  @Get('debug/test-s3')
  @Public()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: '[Debug] Test S3 connection' })
  @ApiOkResponse({ description: 'S3 connection test result' })
  async testS3() {
    if (Env.nodeEnv === 'production') {
      throw new NotFoundException();
    }
    return this.storageConfigService.testS3Connection();
  }
}
