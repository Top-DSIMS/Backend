import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { RequirePermission } from '../../../common/decorators/require-permission.decorator';
import { PermissionGuard } from '../../../common/guards/permission.guard';
import { ApiStandardAuthResponses } from '../../../common/swagger/standard-api-responses.decorator';
import { Audit } from '../../../common/interceptors/audit-log.interceptor';
import { CreateFeeRuleDto } from './dto/create-fee-rule.dto';
import { UpdateFeeRuleDto } from './dto/update-fee-rule.dto';
import { FeeRuleService } from './fee-rule.service';

@ApiTags('Financial — Fee rules')
@ApiBearerAuth('access-token')
@ApiStandardAuthResponses()
@UseGuards(PermissionGuard)
@Controller('financial/fee-rules')
export class FeeRuleController {
  constructor(private readonly svc: FeeRuleService) {}

  @Get()
  @ApiOperation({ summary: 'List fee rules' })
  @RequirePermission({ resource: 'finance:fee-rules', action: 'list' })
  list() {
    return this.svc.list();
  }

  @Post()
  @Audit({ action: 'CREATE', entityType: 'FeeRule' })
  @ApiOperation({ summary: 'Create fee rule' })
  @RequirePermission({ resource: 'finance:fee-rules', action: 'create' })
  create(@Body() dto: CreateFeeRuleDto) {
    return this.svc.create(dto);
  }

  @Patch(':id')
  @Audit({ action: 'UPDATE', entityType: 'FeeRule' })
  @ApiOperation({ summary: 'Update fee rule' })
  @RequirePermission({ resource: 'finance:fee-rules', action: 'update' })
  update(@Param('id') id: string, @Body() dto: UpdateFeeRuleDto) {
    return this.svc.update(id, dto);
  }

  @Delete(':id')
  @Audit({ action: 'DELETE', entityType: 'FeeRule' })
  @ApiOperation({ summary: 'Delete fee rule' })
  @RequirePermission({ resource: 'finance:fee-rules', action: 'delete' })
  remove(@Param('id') id: string) {
    return this.svc.remove(id);
  }
}
