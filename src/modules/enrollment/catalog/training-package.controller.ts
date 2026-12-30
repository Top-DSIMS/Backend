import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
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
import {
  CreateTrainingPackageDto,
  UpdateTrainingPackageDto,
} from './dto/upsert-training-package.dto';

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

  @Post()
  @ApiOperation({ summary: 'Create a training package and base price' })
  @RequirePermission({ resource: 'enrollment:packages', action: 'create' })
  create(@Body() dto: CreateTrainingPackageDto) {
    return this.packages.create(dto);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update a training package or price' })
  @RequirePermission({ resource: 'enrollment:packages', action: 'update' })
  update(@Param('id') id: string, @Body() dto: UpdateTrainingPackageDto) {
    return this.packages.update(id, dto);
  }
}
