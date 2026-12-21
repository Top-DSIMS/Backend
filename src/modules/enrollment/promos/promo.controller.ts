import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { RequirePermission } from '../../../common/decorators/require-permission.decorator';
import { PermissionGuard } from '../../../common/guards/permission.guard';
import { Audit } from '../../../common/interceptors/audit-log.interceptor';
import { ApiStandardAuthResponses } from '../../../common/swagger/standard-api-responses.decorator';
import { CreatePromoCodeDto } from './dto/create-promo-code.dto';
import { UpdatePromoCodeDto } from './dto/update-promo-code.dto';
import { PromoService } from './promo.service';

@ApiTags('Promo Codes')
@ApiBearerAuth('access-token')
@ApiStandardAuthResponses()
@UseGuards(PermissionGuard)
@Controller('promo-codes')
export class PromoController {
  constructor(private readonly promos: PromoService) {}

  @Get()
  @ApiOperation({ summary: 'List promo codes' })
  @RequirePermission({ resource: 'enrollment:promos', action: 'list' })
  list() {
    return this.promos.list();
  }

  @Post()
  @Audit('CREATE')
  @ApiOperation({ summary: 'Create a promo code' })
  @RequirePermission({ resource: 'enrollment:promos', action: 'create' })
  create(@Body() dto: CreatePromoCodeDto) {
    return this.promos.create(dto);
  }

  @Patch(':id')
  @Audit('UPDATE')
  @ApiOperation({ summary: 'Update a promo code' })
  @RequirePermission({ resource: 'enrollment:promos', action: 'update' })
  update(@Param('id') id: string, @Body() dto: UpdatePromoCodeDto) {
    return this.promos.update(id, dto);
  }
}
