import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Put,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiQuery,
  ApiTags,
} from '@nestjs/swagger';
import type { AuthSession } from '../../../auth/auth.service';
import { AuthUser } from '../../../common/decorators/auth-user.decorator';
import { RequirePermission } from '../../../common/decorators/require-permission.decorator';
import { PermissionGuard } from '../../../common/guards/permission.guard';
import { Audit } from '../../../common/interceptors/audit-log.interceptor';
import { ParseUuidPipe } from '../../../common/pipes/parse-uuid.pipe';
import { ApiStandardAuthResponses } from '../../../common/swagger/standard-api-responses.decorator';
import {
  canManageTrainers,
  canViewAllTrainers,
  canViewRatings,
  PRACTICAL_PERMISSIONS,
} from '../shared/practical-training.constants';
import { CreateTrainerDto } from './dto/create-trainer.dto';
import { ListTrainersQueryDto } from './dto/list-trainers-query.dto';
import {
  CreateTrainerUnavailabilityDto,
  SetTrainerAvailabilityDto,
} from './dto/trainer-availability.dto';
import {
  CreateTrainerDocumentDto,
  VerifyTrainerDocumentDto,
} from './dto/trainer-document.dto';
import {
  AssignTrainerVehicleDto,
  TrainerPerformanceQueryDto,
} from './dto/trainer-vehicle.dto';
import {
  RateTrainerDto,
  TrainerRatingsQueryDto,
} from './dto/trainer-rating.dto';
import { UpdateTrainerDto } from './dto/update-trainer.dto';
import { TrainerRatingService } from './trainer-rating.service';
import { TrainerService } from './trainer.service';

@ApiTags('Practical Training — Trainers')
@ApiBearerAuth('access-token')
@ApiStandardAuthResponses()
@UseGuards(PermissionGuard)
@Controller('practical-training/trainers')
export class TrainerController {
  constructor(
    private readonly trainers: TrainerService,
    private readonly ratings: TrainerRatingService,
  ) {}

  @Post()
  @Audit('CREATE')
  @ApiOperation({
    summary: 'Register a driving trainer (Registrar/Admin)',
    description:
      'With `userId`, adds a trainer profile to an existing account. Without it a new staff account is created, which only an admin may do.',
  })
  @ApiCreatedResponse({ description: 'Trainer profile created' })
  @RequirePermission({
    resource: PRACTICAL_PERMISSIONS.trainers,
    action: 'create',
  })
  register(
    @Body() dto: CreateTrainerDto,
    @AuthUser() actor: AuthSession['user'],
  ) {
    return this.trainers.registerTrainer(dto, actor);
  }

  @Get()
  @ApiOperation({ summary: 'List driving trainers' })
  @ApiOkResponse({ description: 'Paginated trainer profiles' })
  @RequirePermission({
    resource: PRACTICAL_PERMISSIONS.trainers,
    action: 'list',
  })
  list(
    @Query() query: ListTrainersQueryDto,
    @AuthUser() user: AuthSession['user'],
  ) {
    return this.trainers.listTrainers(query, canViewRatings(user));
  }

  @Get('me/profile')
  @ApiOperation({ summary: 'Get authenticated trainer profile' })
  @RequirePermission({
    resource: PRACTICAL_PERMISSIONS.trainers,
    action: 'read',
  })
  myProfile(@AuthUser() user: AuthSession['user']) {
    return this.trainers.getMyTrainerProfile(user.id);
  }

  @Get('me/dashboard')
  @ApiOperation({
    summary:
      'Get trainer dashboard (assigned students, today/upcoming sessions, vehicles, pending reschedules)',
  })
  @RequirePermission({
    resource: PRACTICAL_PERMISSIONS.trainers,
    action: 'read',
  })
  myDashboard(@AuthUser() user: AuthSession['user']) {
    return this.trainers.getTrainerDashboard(user.id);
  }

  @Get('documents/expiring')
  @ApiOperation({
    summary: 'List trainer licenses, permits, and documents expiring soon',
  })
  @ApiQuery({ name: 'days', required: false, type: Number })
  @RequirePermission({
    resource: PRACTICAL_PERMISSIONS.trainers,
    action: 'list',
  })
  expiringDocuments(@Query('days') days?: string) {
    const parsedDays = days ? Math.max(1, Number(days) || 30) : 30;
    return this.trainers.getExpiringDocuments(parsedDays);
  }

  @Get('reports/performance')
  @ApiOperation({
    summary:
      'Get trainer attendance and performance report across all trainers (Management/Registrar)',
  })
  @RequirePermission({
    resource: PRACTICAL_PERMISSIONS.trainers,
    action: 'export',
  })
  performanceReport(@Query() query: TrainerPerformanceQueryDto) {
    return this.trainers.getPerformanceReport(query);
  }

  @Post('ratings')
  @Audit('CREATE')
  @ApiOperation({
    summary:
      'Trainee rates the trainer of a completed session (every fifth session and at course end)',
  })
  @RequirePermission({
    resource: PRACTICAL_PERMISSIONS.ratings,
    action: 'create',
  })
  rate(@AuthUser() user: AuthSession['user'], @Body() dto: RateTrainerDto) {
    return this.ratings.rate(user.id, dto);
  }

  @Get('ratings/summary')
  @ApiOperation({
    summary: 'School-wide trainer rating average (Management only)',
  })
  @RequirePermission({
    resource: PRACTICAL_PERMISSIONS.ratings,
    action: 'list',
  })
  ratingsSummary() {
    return this.ratings.overall();
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get a trainer profile by ID' })
  @ApiParam({ name: 'id' })
  @RequirePermission({
    resource: PRACTICAL_PERMISSIONS.trainers,
    action: 'read',
  })
  getById(
    @AuthUser() user: AuthSession['user'],
    @Param('id', ParseUuidPipe) id: string,
  ) {
    return this.trainers.getTrainerById(id, user.id, canViewAllTrainers(user));
  }

  @Get(':id/students')
  @ApiOperation({ summary: 'List students assigned to a trainer' })
  @ApiParam({ name: 'id' })
  @RequirePermission({
    resource: PRACTICAL_PERMISSIONS.trainers,
    action: 'read',
  })
  async assignedStudents(
    @AuthUser() user: AuthSession['user'],
    @Param('id', ParseUuidPipe) id: string,
  ) {
    const profile = await this.trainers.getTrainerById(
      id,
      user.id,
      canViewAllTrainers(user),
    );
    return profile.assignedStudents;
  }

  @Get(':id/ratings')
  @ApiOperation({
    summary:
      'Ratings of a trainer, without trainee names; hidden below five responses',
  })
  @ApiParam({ name: 'id' })
  @RequirePermission({
    resource: PRACTICAL_PERMISSIONS.ratings,
    action: 'read',
  })
  trainerRatings(
    @Param('id', ParseUuidPipe) id: string,
    @Query() query: TrainerRatingsQueryDto,
  ) {
    return this.ratings.forTrainer(id, query);
  }

  @Delete(':id')
  @Audit({ action: 'DELETE', resourceIdParam: 'id', entityType: 'Trainer' })
  @ApiOperation({
    summary:
      'Remove a trainer from the roster (409 while sessions or vehicles are assigned)',
  })
  @ApiParam({ name: 'id' })
  @RequirePermission({
    resource: PRACTICAL_PERMISSIONS.trainers,
    action: 'delete',
  })
  remove(@Param('id', ParseUuidPipe) id: string) {
    return this.trainers.removeTrainer(id);
  }

  @Patch(':id')
  @Audit('UPDATE')
  @ApiOperation({ summary: 'Update a trainer profile' })
  @ApiParam({ name: 'id' })
  @RequirePermission({
    resource: PRACTICAL_PERMISSIONS.trainers,
    action: 'update',
  })
  update(
    @AuthUser() user: AuthSession['user'],
    @Param('id', ParseUuidPipe) id: string,
    @Body() dto: UpdateTrainerDto,
  ) {
    return this.trainers.updateTrainer(
      id,
      user.id,
      dto,
      canManageTrainers(user),
    );
  }

  @Post(':id/documents')
  @Audit('UPLOAD')
  @ApiOperation({
    summary: 'Upload/attach a driving license or qualification document',
  })
  @ApiParam({ name: 'id' })
  @RequirePermission({
    resource: PRACTICAL_PERMISSIONS.trainers,
    action: 'upload',
  })
  addDocument(
    @AuthUser() user: AuthSession['user'],
    @Param('id', ParseUuidPipe) id: string,
    @Body() dto: CreateTrainerDocumentDto,
  ) {
    return this.trainers.addDocument(id, user.id, dto, canManageTrainers(user));
  }

  @Get(':id/documents')
  @ApiOperation({ summary: 'List documents for a trainer' })
  @ApiParam({ name: 'id' })
  @RequirePermission({
    resource: PRACTICAL_PERMISSIONS.trainers,
    action: 'read',
  })
  listDocuments(
    @AuthUser() user: AuthSession['user'],
    @Param('id', ParseUuidPipe) id: string,
  ) {
    return this.trainers.listDocuments(id, user.id, canViewAllTrainers(user));
  }

  @Patch('documents/:documentId/verify')
  @Audit('REVIEW')
  @ApiOperation({
    summary: 'Verify or reject a trainer document (Registrar/Admin)',
  })
  @ApiParam({ name: 'documentId' })
  @RequirePermission({
    resource: PRACTICAL_PERMISSIONS.trainers,
    action: 'approve',
  })
  verifyDocument(
    @AuthUser() user: AuthSession['user'],
    @Param('documentId', ParseUuidPipe) documentId: string,
    @Body() dto: VerifyTrainerDocumentDto,
  ) {
    return this.trainers.verifyDocument(documentId, user.id, dto);
  }

  @Put(':id/availability')
  @Audit('UPDATE')
  @ApiOperation({ summary: 'Set recurring working availability for a trainer' })
  @ApiParam({ name: 'id' })
  @RequirePermission({
    resource: PRACTICAL_PERMISSIONS.trainers,
    action: 'update',
  })
  setAvailability(
    @AuthUser() user: AuthSession['user'],
    @Param('id', ParseUuidPipe) id: string,
    @Body() dto: SetTrainerAvailabilityDto,
  ) {
    return this.trainers.setAvailability(
      id,
      user.id,
      dto,
      canManageTrainers(user),
    );
  }

  @Get(':id/availability')
  @ApiOperation({
    summary: 'Get recurring availability and unavailable periods for a trainer',
  })
  @ApiParam({ name: 'id' })
  @RequirePermission({
    resource: PRACTICAL_PERMISSIONS.trainers,
    action: 'read',
  })
  getAvailability(@Param('id', ParseUuidPipe) id: string) {
    return this.trainers.getAvailability(id);
  }

  @Post(':id/unavailability')
  @Audit('CREATE')
  @ApiOperation({
    summary: 'Add a break, unavailable period, or leave block for a trainer',
  })
  @ApiParam({ name: 'id' })
  @RequirePermission({
    resource: PRACTICAL_PERMISSIONS.trainers,
    action: 'update',
  })
  addUnavailablePeriod(
    @AuthUser() user: AuthSession['user'],
    @Param('id', ParseUuidPipe) id: string,
    @Body() dto: CreateTrainerUnavailabilityDto,
  ) {
    return this.trainers.addUnavailablePeriod(
      id,
      user.id,
      dto,
      canManageTrainers(user),
    );
  }

  @Delete('unavailability/:periodId')
  @Audit('DELETE')
  @ApiOperation({ summary: 'Remove a trainer unavailable period' })
  @ApiParam({ name: 'periodId' })
  @RequirePermission({
    resource: PRACTICAL_PERMISSIONS.trainers,
    action: 'update',
  })
  removeUnavailablePeriod(
    @AuthUser() user: AuthSession['user'],
    @Param('periodId', ParseUuidPipe) periodId: string,
  ) {
    return this.trainers.removeUnavailablePeriod(
      periodId,
      user.id,
      canManageTrainers(user),
    );
  }

  @Post(':id/vehicles')
  @Audit('CREATE')
  @ApiOperation({ summary: 'Assign a training vehicle to a trainer' })
  @ApiParam({ name: 'id' })
  @RequirePermission({
    resource: PRACTICAL_PERMISSIONS.trainers,
    action: 'assign',
  })
  assignVehicle(
    @Param('id', ParseUuidPipe) id: string,
    @Body() dto: AssignTrainerVehicleDto,
  ) {
    return this.trainers.assignVehicle(id, dto);
  }

  @Get(':id/vehicles')
  @ApiOperation({ summary: 'List vehicle assignments for a trainer' })
  @ApiParam({ name: 'id' })
  @RequirePermission({
    resource: PRACTICAL_PERMISSIONS.trainers,
    action: 'read',
  })
  listVehicleAssignments(@Param('id', ParseUuidPipe) id: string) {
    return this.trainers.listVehicleAssignments(id);
  }

  @Patch('vehicle-assignments/:assignmentId/return')
  @Audit('UPDATE')
  @ApiOperation({ summary: 'Return/unassign a vehicle from a trainer' })
  @ApiParam({ name: 'assignmentId' })
  @RequirePermission({
    resource: PRACTICAL_PERMISSIONS.trainers,
    action: 'assign',
  })
  returnVehicle(@Param('assignmentId', ParseUuidPipe) assignmentId: string) {
    return this.trainers.returnVehicle(assignmentId);
  }

  @Get(':id/performance')
  @ApiOperation({ summary: 'Get performance report for a specific trainer' })
  @ApiParam({ name: 'id' })
  @RequirePermission({
    resource: PRACTICAL_PERMISSIONS.trainers,
    action: 'read',
  })
  trainerPerformance(
    @Param('id', ParseUuidPipe) id: string,
    @Query() query: TrainerPerformanceQueryDto,
  ) {
    return this.trainers.getTrainerPerformance(id, query);
  }
}
