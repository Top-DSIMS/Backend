import { Body, Controller, Get, Headers, Param, Post } from '@nestjs/common';
import { AssignVehicleSchema } from './dto/assign-vehicle.dto';
import { FleetService } from './fleet.service';

@Controller('api/v2/fleet/vehicles')
export class FleetController {
  constructor(private readonly fleetService: FleetService) {}

  @Get()
  list() {
    return this.fleetService.listVehicles();
  }

  @Get(':id/eligibility')
  eligibility(@Param('id') id: string) {
    return this.fleetService.checkEligibility(id);
  }

  @Post(':id/assign')
  assign(
    @Param('id') id: string,
    @Body() body: unknown,
    @Headers('x-actor-id') actorId = 'system',
  ) {
    const parsed = AssignVehicleSchema.parse(body);
    return this.fleetService.assignVehicle(
      actorId,
      id,
      parsed.trainerId,
      parsed.reason,
    );
  }
}
