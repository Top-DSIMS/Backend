import { Body, Controller, Post } from '@nestjs/common';
import { CreateWorkOrderSchema } from './dto/work-order.dto';
import { MaintenanceService } from './maintenance.service';

@Controller('api/v2/maintenance/work-orders')
export class MaintenanceController {
  constructor(private readonly maintenanceService: MaintenanceService) {}

  @Post()
  create(@Body() body: unknown) {
    return this.maintenanceService.openWorkOrderAndLock(
      CreateWorkOrderSchema.parse(body),
    );
  }
}
