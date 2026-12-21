import { Controller, Get, Param, Query, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiQuery,
  ApiTags,
} from '@nestjs/swagger';
import {
  LicenseCategory,
  LicenseClass,
} from '../../../../prisma/generated/client';
import { RequirePermission } from '../../../common/decorators/require-permission.decorator';
import { PermissionGuard } from '../../../common/guards/permission.guard';
import { ApiStandardAuthResponses } from '../../../common/swagger/standard-api-responses.decorator';
import { TrainingPackageService } from './training-package.service';

@ApiTags('Training Packages')
@ApiBearerAuth('access-token')
@ApiStandardAuthResponses()
@UseGuards(PermissionGuard)
@Controller('training-packages')
export class TrainingPackageController {
  constructor(private readonly packages: TrainingPackageService) {}

  @Get()
  @ApiOperation({ summary: 'List active training packages' })
  @ApiQuery({ name: 'branchId', required: false })
  @ApiQuery({ name: 'licenseClass', required: false, enum: LicenseClass })
  @ApiQuery({ name: 'licenseCategory', required: false, enum: LicenseCategory })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  @ApiQuery({ name: 'offset', required: false, type: Number })
  @ApiOkResponse({ description: 'Paginated packages' })
  @RequirePermission({ resource: 'enrollment:packages', action: 'list' })
  list(
    @Query('branchId') branchId?: string,
    @Query('licenseClass') licenseClass?: LicenseClass,
    @Query('licenseCategory') licenseCategory?: LicenseCategory,
    @Query('limit') limit?: number,
    @Query('offset') offset?: number,
  ) {
    return this.packages.list({
      branchId,
      licenseClass,
      licenseCategory,
      limit: limit ? Number(limit) : undefined,
      offset: offset ? Number(offset) : undefined,
    });
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get a training package by id' })
  @ApiParam({ name: 'id' })
  @RequirePermission({ resource: 'enrollment:packages', action: 'read' })
  get(@Param('id') id: string) {
    return this.packages.findById(id);
  }
}
