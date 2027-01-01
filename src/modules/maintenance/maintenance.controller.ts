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
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { ApiStandardAuthResponses } from '../../common/swagger/standard-api-responses.decorator';
import { AuthUser } from '../../common/decorators/auth-user.decorator';
import { RequirePermission } from '../../common/decorators/require-permission.decorator';
import { PermissionGuard } from '../../common/guards/permission.guard';
import { Audit } from '../../common/interceptors/audit-log.interceptor';
import { ParseUuidPipe } from '../../common/pipes/parse-uuid.pipe';
import type { AuthSession } from '../../auth/auth.service';
import { MaintenanceService } from './maintenance.service';
import {
  CompleteWorkOrderDto,
  ClearWorkOrderDto,
  CreateMaintenanceRecordDto,
  CreateWorkOrderDto,
  UpdateWorkOrderDto,
} from './dto/maintenance.dto';

@ApiTags('Maintenance')
@ApiBearerAuth('access-token')
@ApiStandardAuthResponses()
@UseGuards(PermissionGuard)
@Controller('maintenance')
export class MaintenanceController {
  constructor(private readonly maintenance: MaintenanceService) {}

  @Post('work-orders')
  @ApiOperation({
    summary: 'Open a maintenance work order and lock the vehicle',
  })
  @RequirePermission({ resource: 'maintenance:records', action: 'create' })
  createWorkOrder(
    @Body() dto: CreateWorkOrderDto,
    @AuthUser() user: AuthSession['user'],
  ) {
    return this.maintenance.createWorkOrder(dto, user.id);
  }

  @Get('work-orders')
  @ApiOperation({ summary: 'List maintenance work orders' })
  @RequirePermission({ resource: 'maintenance:records', action: 'list' })
  listWorkOrders(@Query('vehicleId') vehicleId?: string) {
    return this.maintenance.listWorkOrders(vehicleId);
  }

  @Get('work-orders/:id')
  @ApiOperation({ summary: 'Get a work order' })
  @RequirePermission({ resource: 'maintenance:records', action: 'read' })
  getWorkOrder(@Param('id', ParseUuidPipe) id: string) {
    return this.maintenance.getWorkOrder(id);
  }

  @Patch('work-orders/:id')
  @Audit({
    action: 'UPDATE',
    resourceIdParam: 'id',
    entityType: 'WorkOrder',
  })
  @ApiOperation({
    summary:
      'Update an open work order, or cancel it (cancelling releases the vehicle)',
  })
  @RequirePermission({ resource: 'maintenance:records', action: 'update' })
  updateWorkOrder(
    @Param('id', ParseUuidPipe) id: string,
    @Body() dto: UpdateWorkOrderDto,
    @AuthUser() user: AuthSession['user'],
  ) {
    return this.maintenance.updateWorkOrder(id, dto, user.id);
  }

  @Post('work-orders/:id/complete')
  @ApiOperation({
    summary: 'Complete maintenance and hold the vehicle for inspection',
  })
  @RequirePermission({ resource: 'maintenance:records', action: 'update' })
  complete(
    @Param('id', ParseUuidPipe) id: string,
    @Body() dto: CompleteWorkOrderDto,
    @AuthUser() user: AuthSession['user'],
  ) {
    return this.maintenance.completeWorkOrder(id, dto, user.id);
  }

  @Post('work-orders/:id/clear')
  @ApiOperation({
    summary: 'Clear inspection and return the vehicle to available',
  })
  @RequirePermission({ resource: 'maintenance:records', action: 'approve' })
  clear(
    @Param('id', ParseUuidPipe) id: string,
    @Body() dto: ClearWorkOrderDto,
    @AuthUser() user: AuthSession['user'],
  ) {
    return this.maintenance.clearWorkOrder(id, user.id, dto);
  }

  @Post('records')
  @ApiOperation({ summary: 'Record regular or emergency maintenance' })
  @RequirePermission({ resource: 'maintenance:records', action: 'create' })
  createRecord(
    @Body() dto: CreateMaintenanceRecordDto,
    @AuthUser() user: AuthSession['user'],
  ) {
    return this.maintenance.createRecord(dto, user.id);
  }

  @Get('records')
  @ApiOperation({ summary: 'Vehicle maintenance history' })
  @RequirePermission({ resource: 'maintenance:records', action: 'list' })
  records(@Query('vehicleId') vehicleId?: string) {
    return this.maintenance.listRecords(vehicleId);
  }

  @Get('due')
  @ApiOperation({
    summary: 'Vehicles due or overdue for maintenance this month',
  })
  @RequirePermission({ resource: 'maintenance:records', action: 'list' })
  due() {
    return this.maintenance.dueVehicles();
  }
}
