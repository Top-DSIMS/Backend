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
import { ParseUuidPipe } from '../../common/pipes/parse-uuid.pipe';
import type { AuthSession } from '../../auth/auth.service';
import { SafetyService } from './safety.service';
import {
  ClearAccidentVehicleDto,
  CreateAccidentReportDto,
  UpdateAccidentReportDto,
} from './dto/safety.dto';

@ApiTags('Safety')
@ApiBearerAuth('access-token')
@ApiStandardAuthResponses()
@UseGuards(PermissionGuard)
@Controller('safety')
export class SafetyController {
  constructor(private readonly safety: SafetyService) {}

  @Post('accidents')
  @ApiOperation({ summary: 'Trainer reports a vehicle accident' })
  @RequirePermission({ resource: 'safety:accidents', action: 'create' })
  create(
    @Body() dto: CreateAccidentReportDto,
    @AuthUser() user: AuthSession['user'],
  ) {
    return this.safety.reportAccident({ ...dto, trainerUserId: user.id });
  }

  @Get('accidents')
  @ApiOperation({ summary: 'List accident reports' })
  @RequirePermission({ resource: 'safety:accidents', action: 'list' })
  list(@Query('vehicleId') vehicleId?: string) {
    return this.safety.listAccidents(vehicleId);
  }

  @Get('accidents/:id')
  @ApiOperation({ summary: 'Get an accident report' })
  @RequirePermission({ resource: 'safety:accidents', action: 'read' })
  get(@Param('id', ParseUuidPipe) id: string) {
    return this.safety.getAccident(id);
  }

  @Patch('accidents/:id')
  @ApiOperation({ summary: 'Update accident investigation status and details' })
  @RequirePermission({ resource: 'safety:accidents', action: 'update' })
  update(
    @Param('id', ParseUuidPipe) id: string,
    @Body() dto: UpdateAccidentReportDto,
    @AuthUser() user: AuthSession['user'],
  ) {
    return this.safety.updateAccident(id, dto, user.id);
  }

  @Post('accidents/:id/hold')
  @ApiOperation({ summary: 'Mark the involved vehicle unavailable' })
  @RequirePermission({ resource: 'safety:accidents', action: 'update' })
  hold(
    @Param('id', ParseUuidPipe) id: string,
    @AuthUser() user: AuthSession['user'],
  ) {
    return this.safety.holdVehicle(id, user.id);
  }

  @Post('accidents/:id/clear')
  @ApiOperation({ summary: 'Clear a vehicle after inspection' })
  @RequirePermission({ resource: 'safety:accidents', action: 'approve' })
  clear(
    @Param('id', ParseUuidPipe) id: string,
    @Body() dto: ClearAccidentVehicleDto,
    @AuthUser() user: AuthSession['user'],
  ) {
    return this.safety.clearVehicle(id, user.id, dto);
  }
}
