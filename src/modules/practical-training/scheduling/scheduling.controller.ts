import {
  Body,
  Controller,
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
  canManageSchedules,
  canViewAllSchedules,
  PRACTICAL_PERMISSIONS,
} from '../shared/practical-training.constants';
import {
  CreateTrainingSessionDto,
  UpdateTrainingSessionDto,
} from './dto/create-session.dto';
import {
  AutoMatchQueryDto,
  ListSessionsQueryDto,
} from './dto/list-sessions-query.dto';
import {
  CancelSessionDto,
  CreateRescheduleRequestDto,
  DecideRescheduleRequestDto,
  ReplaceVehicleDto,
} from './dto/reschedule-cancel.dto';
import {
  AssignWaitlistDto,
  CreateWaitlistEntryDto,
  SetTraineeAvailabilityDto,
} from './dto/waitlist-availability.dto';
import { SchedulingService } from './scheduling.service';

@ApiTags('Practical Training — Scheduling')
@ApiBearerAuth('access-token')
@ApiStandardAuthResponses()
@UseGuards(PermissionGuard)
@Controller('practical-training/schedules')
export class SchedulingController {
  constructor(private readonly scheduling: SchedulingService) {}

  @Post('sessions')
  @Audit('CREATE')
  @ApiOperation({
    summary:
      'Create and assign a practical training session (student, trainer, vehicle, yard)',
  })
  @ApiCreatedResponse({ description: 'Training session scheduled' })
  @RequirePermission({
    resource: PRACTICAL_PERMISSIONS.schedules,
    action: 'create',
  })
  createSession(
    @AuthUser() user: AuthSession['user'],
    @Body() dto: CreateTrainingSessionDto,
  ) {
    return this.scheduling.createSession(
      user.id,
      dto,
      canManageSchedules(user),
    );
  }

  @Get('sessions')
  @ApiOperation({
    summary:
      'List practical training sessions (scoped to own for student/trainer, all for registrar/management)',
  })
  @ApiOkResponse({ description: 'Paginated training sessions' })
  @RequirePermission({
    resource: PRACTICAL_PERMISSIONS.schedules,
    action: 'list',
  })
  listSessions(
    @AuthUser() user: AuthSession['user'],
    @Query() query: ListSessionsQueryDto,
  ) {
    return this.scheduling.listSessions(
      user.id,
      query,
      canViewAllSchedules(user),
    );
  }

  @Post('auto-match')
  @ApiOperation({
    summary:
      'Recommend valid combinations of available trainers, vehicles, and yards for a slot',
  })
  @RequirePermission({
    resource: PRACTICAL_PERMISSIONS.schedules,
    action: 'assign',
  })
  autoMatch(@Body() dto: AutoMatchQueryDto) {
    return this.scheduling.autoMatch(dto);
  }

  @Get('reports/utilization')
  @ApiOperation({
    summary:
      'Get trainer and vehicle utilization report (Management/Registrar)',
  })
  @ApiQuery({ name: 'from', required: false })
  @ApiQuery({ name: 'to', required: false })
  @ApiQuery({ name: 'branchId', required: false })
  @RequirePermission({
    resource: PRACTICAL_PERMISSIONS.schedules,
    action: 'export',
  })
  utilizationReport(
    @Query('from') from?: string,
    @Query('to') to?: string,
    @Query('branchId') branchId?: string,
  ) {
    return this.scheduling.getUtilizationReport(from, to, branchId);
  }

  @Get('reschedule-requests')
  @ApiOperation({ summary: 'List session reschedule requests' })
  @RequirePermission({
    resource: PRACTICAL_PERMISSIONS.schedules,
    action: 'list',
  })
  listRescheduleRequests(@AuthUser() user: AuthSession['user']) {
    return this.scheduling.listRescheduleRequests(
      user.id,
      canViewAllSchedules(user),
    );
  }

  @Patch('reschedule-requests/:requestId/decide')
  @Audit('REVIEW')
  @ApiOperation({
    summary: 'Approve or reject a session reschedule request (Registrar/Admin)',
  })
  @ApiParam({ name: 'requestId' })
  @RequirePermission({
    resource: PRACTICAL_PERMISSIONS.schedules,
    action: 'approve',
  })
  decideReschedule(
    @AuthUser() user: AuthSession['user'],
    @Param('requestId', ParseUuidPipe) requestId: string,
    @Body() dto: DecideRescheduleRequestDto,
  ) {
    return this.scheduling.decideRescheduleRequest(requestId, user.id, dto);
  }

  @Post('waitlist')
  @Audit('CREATE')
  @ApiOperation({ summary: 'Join the practical training waiting list' })
  @RequirePermission({
    resource: PRACTICAL_PERMISSIONS.schedules,
    action: 'create',
  })
  joinWaitlist(
    @AuthUser() user: AuthSession['user'],
    @Body() dto: CreateWaitlistEntryDto,
  ) {
    return this.scheduling.joinWaitlist(user.id, dto, canManageSchedules(user));
  }

  @Get('waitlist')
  @ApiOperation({ summary: 'List practical training waiting list entries' })
  @RequirePermission({
    resource: PRACTICAL_PERMISSIONS.schedules,
    action: 'list',
  })
  listWaitlist(@AuthUser() user: AuthSession['user']) {
    return this.scheduling.listWaitlist(user.id, canViewAllSchedules(user));
  }

  @Post('waitlist/:entryId/assign')
  @Audit('CREATE')
  @ApiOperation({
    summary:
      'Assign a waiting-list student to a newly scheduled practical session (Registrar/Admin)',
  })
  @ApiParam({ name: 'entryId' })
  @RequirePermission({
    resource: PRACTICAL_PERMISSIONS.schedules,
    action: 'assign',
  })
  assignFromWaitlist(
    @AuthUser() user: AuthSession['user'],
    @Param('entryId', ParseUuidPipe) entryId: string,
    @Body() dto: AssignWaitlistDto,
  ) {
    return this.scheduling.assignFromWaitlist(entryId, user.id, dto);
  }

  @Post('waitlist/:entryId/accept')
  @Audit('UPDATE')
  @ApiOperation({ summary: 'Student accepts a waiting-list slot offer' })
  @ApiParam({ name: 'entryId' })
  @RequirePermission({
    resource: PRACTICAL_PERMISSIONS.schedules,
    action: 'create',
  })
  acceptWaitlist(
    @AuthUser() user: AuthSession['user'],
    @Param('entryId', ParseUuidPipe) entryId: string,
  ) {
    return this.scheduling.acceptWaitlistOffer(entryId, user.id);
  }

  @Post('waitlist/:entryId/decline')
  @Audit('UPDATE')
  @ApiOperation({ summary: 'Student declines a waiting-list slot offer' })
  @ApiParam({ name: 'entryId' })
  @RequirePermission({
    resource: PRACTICAL_PERMISSIONS.schedules,
    action: 'create',
  })
  declineWaitlist(
    @AuthUser() user: AuthSession['user'],
    @Param('entryId', ParseUuidPipe) entryId: string,
  ) {
    return this.scheduling.declineWaitlistOffer(entryId, user.id);
  }

  @Put('trainees/:traineeProfileId/availability')
  @Audit('UPDATE')
  @ApiOperation({ summary: 'Set recurring availability for a trainee' })
  @ApiParam({ name: 'traineeProfileId' })
  @RequirePermission({
    resource: PRACTICAL_PERMISSIONS.schedules,
    action: 'update',
  })
  setTraineeAvailability(
    @AuthUser() user: AuthSession['user'],
    @Param('traineeProfileId', ParseUuidPipe) traineeProfileId: string,
    @Body() dto: SetTraineeAvailabilityDto,
  ) {
    return this.scheduling.setTraineeAvailability(
      traineeProfileId,
      user.id,
      dto,
      canManageSchedules(user),
    );
  }

  @Get('trainees/:traineeProfileId/availability')
  @ApiOperation({ summary: 'Get recurring availability for a trainee' })
  @ApiParam({ name: 'traineeProfileId' })
  @RequirePermission({
    resource: PRACTICAL_PERMISSIONS.schedules,
    action: 'read',
  })
  getTraineeAvailability(
    @AuthUser() user: AuthSession['user'],
    @Param('traineeProfileId', ParseUuidPipe) traineeProfileId: string,
  ) {
    return this.scheduling.getTraineeAvailability(
      traineeProfileId,
      user.id,
      canViewAllSchedules(user),
    );
  }

  @Get('sessions/:id')
  @ApiOperation({ summary: 'Get a practical training session by ID' })
  @ApiParam({ name: 'id' })
  @RequirePermission({
    resource: PRACTICAL_PERMISSIONS.schedules,
    action: 'read',
  })
  getSession(
    @AuthUser() user: AuthSession['user'],
    @Param('id', ParseUuidPipe) id: string,
  ) {
    return this.scheduling.getSessionById(
      id,
      user.id,
      canViewAllSchedules(user),
    );
  }

  @Patch('sessions/:id')
  @Audit('UPDATE')
  @ApiOperation({
    summary: 'Modify/reassign a scheduled training session (Registrar/Admin)',
  })
  @ApiParam({ name: 'id' })
  @RequirePermission({
    resource: PRACTICAL_PERMISSIONS.schedules,
    action: 'assign',
  })
  updateSession(
    @AuthUser() user: AuthSession['user'],
    @Param('id', ParseUuidPipe) id: string,
    @Body() dto: UpdateTrainingSessionDto,
  ) {
    return this.scheduling.updateSession(id, user.id, dto);
  }

  @Get('sessions/:id/alternative-slots')
  @ApiOperation({
    summary: 'List available alternative 1-hour slots for rescheduling',
  })
  @ApiParam({ name: 'id' })
  @RequirePermission({
    resource: PRACTICAL_PERMISSIONS.schedules,
    action: 'read',
  })
  alternativeSlots(
    @Param('id', ParseUuidPipe) id: string,
    @Query('days') days?: string,
  ) {
    const parsedDays = days ? Math.min(30, Math.max(1, Number(days) || 7)) : 7;
    return this.scheduling.getAlternativeSlots(id, parsedDays);
  }

  @Post('sessions/:id/reschedule-requests')
  @Audit('CREATE')
  @ApiOperation({ summary: 'Request rescheduling for a training session' })
  @ApiParam({ name: 'id' })
  @RequirePermission({
    resource: PRACTICAL_PERMISSIONS.schedules,
    action: 'create',
  })
  requestReschedule(
    @AuthUser() user: AuthSession['user'],
    @Param('id', ParseUuidPipe) id: string,
    @Body() dto: CreateRescheduleRequestDto,
  ) {
    return this.scheduling.requestReschedule(
      id,
      user.id,
      dto,
      canManageSchedules(user),
    );
  }

  @Post('sessions/:id/cancel')
  @Audit('UPDATE')
  @ApiOperation({ summary: 'Cancel a training session with a reason' })
  @ApiParam({ name: 'id' })
  @RequirePermission({
    resource: PRACTICAL_PERMISSIONS.schedules,
    action: 'update',
  })
  cancelSession(
    @AuthUser() user: AuthSession['user'],
    @Param('id', ParseUuidPipe) id: string,
    @Body() dto: CancelSessionDto,
  ) {
    return this.scheduling.cancelSession(
      id,
      user.id,
      dto,
      canManageSchedules(user),
    );
  }

  @Get('sessions/:id/replacement-vehicles')
  @ApiOperation({
    summary: 'Suggest available replacement vehicles for a training session',
  })
  @ApiParam({ name: 'id' })
  @RequirePermission({
    resource: PRACTICAL_PERMISSIONS.schedules,
    action: 'assign',
  })
  suggestReplacementVehicles(@Param('id', ParseUuidPipe) id: string) {
    return this.scheduling.suggestReplacementVehicles(id);
  }

  @Post('sessions/:id/replace-vehicle')
  @Audit('UPDATE')
  @ApiOperation({
    summary:
      'Approve and apply a replacement vehicle for a training session (Registrar/Admin)',
  })
  @ApiParam({ name: 'id' })
  @RequirePermission({
    resource: PRACTICAL_PERMISSIONS.schedules,
    action: 'assign',
  })
  replaceVehicle(
    @AuthUser() user: AuthSession['user'],
    @Param('id', ParseUuidPipe) id: string,
    @Body() dto: ReplaceVehicleDto,
  ) {
    return this.scheduling.replaceVehicle(id, user.id, dto);
  }

  @Get('sessions/:id/history')
  @ApiOperation({
    summary:
      'Get complete scheduling and vehicle substitution history for a session',
  })
  @ApiParam({ name: 'id' })
  @RequirePermission({
    resource: PRACTICAL_PERMISSIONS.schedules,
    action: 'read',
  })
  getSessionHistory(@Param('id', ParseUuidPipe) id: string) {
    return this.scheduling.getSessionHistory(id);
  }
}
