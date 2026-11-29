import { Body, Controller, Get, Post, Query, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOkResponse,
  ApiOperation,
  ApiQuery,
  ApiTags,
} from '@nestjs/swagger';
import { PublicCurrencyRowDto } from '../dto/swagger/financial-wallet-currency.swagger.dto';
import { Public } from '../../../common/decorators/public.decorator';
import { RequirePermission } from '../../../common/decorators/require-permission.decorator';
import { PermissionGuard } from '../../../common/guards/permission.guard';
import { ApiStandardAuthResponses } from '../../../common/swagger/standard-api-responses.decorator';
import { CurrencyService } from './currency.service';
import { CreateCurrencyDto } from './dto/create-currency.dto';
import { CreateExchangeRateDto } from './dto/create-exchange-rate.dto';

@ApiTags('Financial — Currency')
@Controller('financial/currencies')
export class CurrencyController {
  constructor(private readonly svc: CurrencyService) {}

  @Public()
  @Get('public/active')
  @ApiOperation({ summary: 'List active currencies (public)' })
  @ApiOkResponse({
    description: 'Active currencies for public pricing / UI',
    type: PublicCurrencyRowDto,
    isArray: true,
  })
  listActivePublic() {
    return this.svc.listActive();
  }

  @ApiBearerAuth('access-token')
  @ApiStandardAuthResponses()
  @UseGuards(PermissionGuard)
  @Get()
  @ApiOperation({ summary: 'List all currencies (admin)' })
  @ApiOkResponse({ description: 'All currency records' })
  @RequirePermission({ resource: 'finance:currency', action: 'list' })
  listAll() {
    return this.svc.listAll();
  }

  @ApiBearerAuth('access-token')
  @ApiStandardAuthResponses()
  @UseGuards(PermissionGuard)
  @Post()
  @ApiOperation({ summary: 'Create currency' })
  @ApiOkResponse({ description: 'Created currency' })
  @RequirePermission({ resource: 'finance:currency', action: 'create' })
  create(@Body() dto: CreateCurrencyDto) {
    return this.svc.create(dto);
  }

  @ApiBearerAuth('access-token')
  @ApiStandardAuthResponses()
  @UseGuards(PermissionGuard)
  @Post('exchange-rates')
  @ApiOperation({ summary: 'Create exchange rate row' })
  @ApiOkResponse({ description: 'Created exchange rate' })
  @RequirePermission({ resource: 'finance:currency', action: 'create' })
  createRate(@Body() dto: CreateExchangeRateDto) {
    return this.svc.createExchangeRate(dto);
  }

  @ApiBearerAuth('access-token')
  @ApiStandardAuthResponses()
  @UseGuards(PermissionGuard)
  @Get('exchange-rates')
  @ApiOperation({ summary: 'List exchange rates' })
  @ApiQuery({
    name: 'from',
    required: false,
    description: 'Filter by source currency code (3 letters)',
  })
  @ApiQuery({
    name: 'to',
    required: false,
    description: 'Filter by target currency code (3 letters)',
  })
  @ApiOkResponse({ description: 'Exchange rate rows' })
  @RequirePermission({ resource: 'finance:currency', action: 'list' })
  listRates(@Query('from') from?: string, @Query('to') to?: string) {
    return this.svc.listExchangeRates(from, to);
  }
}
