import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Query,
  StreamableFile,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { ApiStandardAuthResponses } from '../../common/swagger/standard-api-responses.decorator';
import { AuthUser } from '../../common/decorators/auth-user.decorator';
import { RequirePermission } from '../../common/decorators/require-permission.decorator';
import { PermissionGuard } from '../../common/guards/permission.guard';
import { ParseUuidPipe } from '../../common/pipes/parse-uuid.pipe';
import type { AuthSession } from '../../auth/auth.service';
import { FuelService } from './fuel.service';
import {
  CreateFuelAllocationDto,
  CreateFuelExpenseDto,
  CreateFuelTopUpDto,
  GenerateWeeklyAllocationsDto,
  PayFuelAllocationDto,
  ReviewFuelTopUpDto,
} from './dto/fuel.dto';

@ApiTags('Fuel')
@ApiBearerAuth('access-token')
@ApiStandardAuthResponses()
@UseGuards(PermissionGuard)
@Controller('fuel')
export class FuelController {
  constructor(private readonly fuel: FuelService) {}

  @Post('allocations/generate')
  @ApiOperation({
    summary: 'Generate weekly fuel allocations from trainee counts',
  })
  @RequirePermission({ resource: 'fuel:allocations', action: 'create' })
  generate(
    @Body() dto: GenerateWeeklyAllocationsDto,
    @AuthUser() user: AuthSession['user'],
  ) {
    return this.fuel.generateWeeklyAllocations(dto, user.id);
  }

  @Post('allocations')
  @ApiOperation({ summary: 'Allocate weekly fuel money to a trainer' })
  @RequirePermission({ resource: 'fuel:allocations', action: 'create' })
  createAllocation(
    @Body() dto: CreateFuelAllocationDto,
    @AuthUser() user: AuthSession['user'],
  ) {
    return this.fuel.createAllocation(dto, user.id);
  }

  @Get('allocations')
  @ApiOperation({ summary: 'List weekly fuel allocations' })
  @RequirePermission({ resource: 'fuel:allocations', action: 'list' })
  listAllocations(
    @Query('trainerUserId') trainerUserId?: string,
    @Query('weekStart') weekStart?: string,
  ) {
    return this.fuel.listAllocations({ trainerUserId, weekStart });
  }

  @Get('allocations/:id')
  @ApiOperation({ summary: 'Get a weekly fuel allocation' })
  @RequirePermission({ resource: 'fuel:allocations', action: 'read' })
  getAllocation(@Param('id', ParseUuidPipe) id: string) {
    return this.fuel.getAllocation(id);
  }

  @Post('allocations/:id/pay')
  @ApiOperation({
    summary:
      'Optionally record an external payment reference for a weekly allocation',
  })
  @RequirePermission({ resource: 'fuel:allocations', action: 'update' })
  payAllocation(
    @Param('id', ParseUuidPipe) id: string,
    @Body() dto: PayFuelAllocationDto,
    @AuthUser() user: AuthSession['user'],
  ) {
    return this.fuel.payAllocation(id, dto, user.id);
  }

  @Post('top-ups')
  @ApiOperation({ summary: 'Trainer requests additional fuel money' })
  @RequirePermission({ resource: 'fuel:topups', action: 'create' })
  requestTopUp(
    @Body() dto: CreateFuelTopUpDto,
    @AuthUser() user: AuthSession['user'],
  ) {
    return this.fuel.requestTopUp(user.id, dto);
  }

  @Get('top-ups')
  @ApiOperation({ summary: 'List additional fuel requests' })
  @RequirePermission({ resource: 'fuel:topups', action: 'list' })
  listTopUps(
    @Query('trainerUserId') trainerUserId?: string,
    @Query('status') status?: string,
  ) {
    return this.fuel.listTopUps({ trainerUserId, status });
  }

  @Post('top-ups/:id/approve')
  @ApiOperation({ summary: 'Approve an additional fuel request' })
  @RequirePermission({ resource: 'fuel:topups', action: 'approve' })
  approve(
    @Param('id', ParseUuidPipe) id: string,
    @Body() dto: ReviewFuelTopUpDto,
    @AuthUser() user: AuthSession['user'],
  ) {
    return this.fuel.reviewTopUp(id, true, dto, user.id);
  }

  @Post('top-ups/:id/reject')
  @ApiOperation({ summary: 'Reject an additional fuel request' })
  @RequirePermission({ resource: 'fuel:topups', action: 'reject' })
  reject(
    @Param('id', ParseUuidPipe) id: string,
    @Body() dto: ReviewFuelTopUpDto,
    @AuthUser() user: AuthSession['user'],
  ) {
    return this.fuel.reviewTopUp(id, false, dto, user.id);
  }

  @Post('top-ups/:id/pay')
  @ApiOperation({
    summary:
      'Optionally record an external payment reference for an approved top-up',
  })
  @RequirePermission({ resource: 'fuel:topups', action: 'update' })
  payTopUp(
    @Param('id', ParseUuidPipe) id: string,
    @Body() dto: PayFuelAllocationDto,
    @AuthUser() user: AuthSession['user'],
  ) {
    return this.fuel.payTopUp(id, dto, user.id);
  }

  @Post('expenses')
  @ApiOperation({
    summary: 'Record fuel expenditure against a trainer allocation',
  })
  @RequirePermission({ resource: 'fuel:expenses', action: 'create' })
  expense(
    @Body() dto: CreateFuelExpenseDto,
    @AuthUser() user: AuthSession['user'],
  ) {
    return this.fuel.recordExpense(user.id, dto);
  }

  @Get('expenses')
  @ApiOperation({ summary: 'List fuel expenses by trainer or vehicle' })
  @RequirePermission({ resource: 'fuel:expenses', action: 'list' })
  listExpenses(
    @Query('trainerUserId') trainerUserId?: string,
    @Query('vehicleId') vehicleId?: string,
  ) {
    return this.fuel.listExpenses({ trainerUserId, vehicleId });
  }

  @Get('balances')
  @ApiOperation({
    summary: 'Fuel allocation, expenditure and remaining balances',
  })
  @RequirePermission({ resource: 'fuel:allocations', action: 'list' })
  balances(@Query('trainerUserId') trainerUserId?: string) {
    return this.fuel.balances(trainerUserId);
  }

  @Get('reports/weekly')
  @ApiOperation({ summary: 'Weekly fuel expenditure report' })
  @RequirePermission({ resource: 'fuel:allocations', action: 'read' })
  weeklyReport(@Query('weekStart') weekStart?: string) {
    return this.fuel.weeklyReport(weekStart);
  }

  @Get('reports/weekly/export')
  @ApiOperation({ summary: 'Export weekly fuel expenditure report' })
  @RequirePermission({ resource: 'fuel:allocations', action: 'read' })
  async exportWeekly(
    @Query('weekStart') weekStart?: string,
    @Query('format') format = 'CSV',
  ) {
    const file = await this.fuel.exportWeeklyReport(
      weekStart,
      format.toUpperCase() as 'PDF' | 'CSV' | 'EXCEL' | 'JSON',
    );
    return new StreamableFile(file.body, {
      type: file.contentType,
      disposition: `attachment; filename="${file.fileName}"`,
    });
  }
}
