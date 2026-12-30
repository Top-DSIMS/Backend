import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiParam,
  ApiTags,
} from '@nestjs/swagger';
import { ApiStandardAuthResponses } from '../../common/swagger/standard-api-responses.decorator';
import { AuthUser } from '../../common/decorators/auth-user.decorator';
import { RequirePermission } from '../../common/decorators/require-permission.decorator';
import { PermissionGuard } from '../../common/guards/permission.guard';
import { ParseUuidPipe } from '../../common/pipes/parse-uuid.pipe';
import type { AuthSession } from '../../auth/auth.service';
import { FleetService } from './fleet.service';
import {
  AssignVehicleDto,
  CreateVehicleDocumentDto,
  CreateVehicleDto,
  ListVehiclesQueryDto,
  RecordVehicleLocationDto,
  ReplaceVehicleDto,
  UpdateVehicleDto,
} from './dto/fleet.dto';

@ApiTags('Fleet')
@ApiBearerAuth('access-token')
@ApiStandardAuthResponses()
@UseGuards(PermissionGuard)
@Controller('fleet')
export class FleetController {
  constructor(private readonly fleet: FleetService) {}

  @Get('vehicles')
  @ApiOperation({ summary: 'List training vehicles' })
  @RequirePermission({ resource: 'fleet:vehicles', action: 'list' })
  list(@Query() query: ListVehiclesQueryDto) {
    return this.fleet.listVehicles(query);
  }

  @Post('vehicles')
  @ApiOperation({ summary: 'Register a training vehicle' })
  @RequirePermission({ resource: 'fleet:vehicles', action: 'create' })
  create(@Body() dto: CreateVehicleDto, @AuthUser() user: AuthSession['user']) {
    return this.fleet.createVehicle(dto, user.id);
  }

  @Get('locations')
  @ApiOperation({ summary: 'Latest GPS location for each vehicle' })
  @RequirePermission({ resource: 'fleet:gps', action: 'list' })
  locations() {
    return this.fleet.latestLocations();
  }

  @Get('utilization')
  @ApiOperation({ summary: 'Fleet utilization report' })
  @RequirePermission({ resource: 'fleet:vehicles', action: 'read' })
  utilization() {
    return this.fleet.utilization();
  }

  @Get('expiring-documents')
  @ApiOperation({
    summary: 'Vehicles with insurance or registration nearing expiry',
  })
  @RequirePermission({ resource: 'fleet:vehicles', action: 'list' })
  expiring() {
    return this.fleet.expiringDocuments();
  }

  @Get('vehicles/:id')
  @ApiOperation({ summary: 'Get vehicle details' })
  @ApiParam({ name: 'id' })
  @RequirePermission({ resource: 'fleet:vehicles', action: 'read' })
  get(@Param('id', ParseUuidPipe) id: string) {
    return this.fleet.getVehicle(id);
  }

  @Patch('vehicles/:id')
  @ApiOperation({ summary: 'Update vehicle information or status' })
  @RequirePermission({ resource: 'fleet:vehicles', action: 'update' })
  update(
    @Param('id', ParseUuidPipe) id: string,
    @Body() dto: UpdateVehicleDto,
    @AuthUser() user: AuthSession['user'],
  ) {
    return this.fleet.updateVehicle(id, dto, user.id);
  }

  @Delete('vehicles/:id')
  @ApiOperation({ summary: 'Retire a vehicle' })
  @RequirePermission({ resource: 'fleet:vehicles', action: 'delete' })
  retire(
    @Param('id', ParseUuidPipe) id: string,
    @AuthUser() user: AuthSession['user'],
  ) {
    return this.fleet.retireVehicle(id, user.id);
  }

  @Get('vehicles/:id/eligibility')
  @ApiOperation({ summary: 'Check whether a vehicle can be scheduled' })
  @RequirePermission({ resource: 'fleet:vehicles', action: 'read' })
  eligibility(@Param('id', ParseUuidPipe) id: string) {
    return this.fleet.checkEligibility(id);
  }

  @Post('vehicles/:id/assign')
  @ApiOperation({ summary: 'Assign a vehicle to a trainer' })
  @RequirePermission({ resource: 'fleet:vehicles', action: 'assign' })
  assign(
    @Param('id', ParseUuidPipe) id: string,
    @Body() dto: AssignVehicleDto,
    @AuthUser() user: AuthSession['user'],
  ) {
    return this.fleet.assignVehicle(id, dto, user.id);
  }

  @Post('vehicles/:id/unassign')
  @ApiOperation({ summary: 'Return a vehicle from a trainer' })
  @RequirePermission({ resource: 'fleet:vehicles', action: 'assign' })
  unassign(
    @Param('id', ParseUuidPipe) id: string,
    @AuthUser() user: AuthSession['user'],
  ) {
    return this.fleet.unassignVehicle(id, user.id);
  }

  @Post('vehicles/:id/replace')
  @ApiOperation({
    summary: 'Replace an unavailable vehicle with an available one',
  })
  @RequirePermission({ resource: 'fleet:vehicles', action: 'assign' })
  replace(
    @Param('id', ParseUuidPipe) id: string,
    @Body() dto: ReplaceVehicleDto,
    @AuthUser() user: AuthSession['user'],
  ) {
    return this.fleet.replaceVehicle(id, dto, user.id);
  }

  @Get('vehicles/:id/replacements')
  @ApiOperation({ summary: 'Suggest available replacement vehicles' })
  @RequirePermission({ resource: 'fleet:vehicles', action: 'list' })
  replacements(@Param('id', ParseUuidPipe) id: string) {
    return this.fleet.listReplacementCandidates(id);
  }

  @Get('vehicles/:id/documents')
  @ApiOperation({ summary: 'List insurance and registration document history' })
  @RequirePermission({ resource: 'fleet:vehicles', action: 'read' })
  documents(@Param('id', ParseUuidPipe) id: string) {
    return this.fleet.listDocuments(id);
  }

  @Post('vehicles/:id/documents')
  @ApiOperation({
    summary: 'Upload an insurance or registration document record',
  })
  @RequirePermission({ resource: 'fleet:vehicles', action: 'upload' })
  addDocument(
    @Param('id', ParseUuidPipe) id: string,
    @Body() dto: CreateVehicleDocumentDto,
  ) {
    return this.fleet.addDocument(id, dto);
  }

  @Get('vehicles/:id/history')
  @ApiOperation({ summary: 'Vehicle assignment and availability history' })
  @RequirePermission({ resource: 'fleet:vehicles', action: 'read' })
  history(@Param('id', ParseUuidPipe) id: string) {
    return this.fleet.vehicleHistory(id);
  }

  @Get('vehicles/:id/utilization')
  @ApiOperation({ summary: 'Utilization for one vehicle' })
  @RequirePermission({ resource: 'fleet:vehicles', action: 'read' })
  vehicleUtilization(@Param('id', ParseUuidPipe) id: string) {
    return this.fleet.utilization(id);
  }

  @Post('vehicles/:id/location')
  @ApiOperation({ summary: 'Record a GPS ping for a vehicle' })
  @RequirePermission({ resource: 'fleet:gps', action: 'create' })
  ping(
    @Param('id', ParseUuidPipe) id: string,
    @Body() dto: RecordVehicleLocationDto,
  ) {
    return this.fleet.recordLocation(id, dto);
  }
}
