import { Module } from '@nestjs/common';
import { PrismaModule } from '../../prisma/prisma.module';
import { NotificationModule } from '../notification/notification.module';
import { PermissionModule } from '../permission/permission.module';
import { FleetModule } from '../fleet/fleet.module';
import { AttendanceController } from './attendance/attendance.controller';
import { AttendanceService } from './attendance/attendance.service';
import { SchedulingController } from './scheduling/scheduling.controller';
import { SchedulingService } from './scheduling/scheduling.service';
import { TrainerController } from './trainers/trainer.controller';
import { TrainerService } from './trainers/trainer.service';

@Module({
  imports: [PrismaModule, PermissionModule, NotificationModule, FleetModule],
  controllers: [TrainerController, SchedulingController, AttendanceController],
  providers: [TrainerService, SchedulingService, AttendanceService],
  exports: [TrainerService, SchedulingService, AttendanceService],
})
export class PracticalTrainingModule {}
