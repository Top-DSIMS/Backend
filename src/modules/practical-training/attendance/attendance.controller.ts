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
import {
  ApiBearerAuth,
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
  canApproveAttendanceCorrections,
  canViewAllAttendance,
  PRACTICAL_PERMISSIONS,
} from '../shared/practical-training.constants';
import { AttendanceService } from './attendance.service';
import {
  CreateAttendanceCorrectionDto,
  DecideAttendanceCorrectionDto,
  EarlyTerminationDto,
  ListAttendanceQueryDto,
  TrainerVerifyAttendanceDto,
} from './dto/attendance-correction.dto';
import {
  GenerateQrDto,
  QrCheckInDto,
  QrCheckOutDto,
} from './dto/qr-attendance.dto';

@ApiTags('Practical Training — Attendance')
@ApiBearerAuth('access-token')
@ApiStandardAuthResponses()
@UseGuards(PermissionGuard)
@Controller('practical-training/attendance')
export class AttendanceController {
  constructor(private readonly attendance: AttendanceService) {}

  @Post('sessions/:sessionId/qr')
  @Audit('CREATE')
  @ApiOperation({
    summary:
      'Generate a student-specific expiring QR code for a practical training session (Trainer/Admin)',
  })
  @ApiParam({ name: 'sessionId' })
  @RequirePermission({
    resource: PRACTICAL_PERMISSIONS.attendance,
    action: 'update',
  })
  generateQr(
    @AuthUser() user: AuthSession['user'],
    @Param('sessionId', ParseUuidPipe) sessionId: string,
    @Body() dto: GenerateQrDto,
  ) {
    return this.attendance.generateSessionQr(
      sessionId,
      user.id,
      dto,
      canApproveAttendanceCorrections(user),
    );
  }

  @Post('check-in')
  @Audit('CREATE')
  @ApiOperation({
    summary: 'Student QR check-in with server timestamp and GPS verification',
  })
  @RequirePermission({
    resource: PRACTICAL_PERMISSIONS.attendance,
    action: 'create',
  })
  checkIn(@AuthUser() user: AuthSession['user'], @Body() dto: QrCheckInDto) {
    return this.attendance.checkIn(user.id, dto);
  }

  @Post('check-out')
  @Audit('UPDATE')
  @ApiOperation({
    summary:
      'Student check-out with actual duration calculation and 1-hour tracking',
  })
  @RequirePermission({
    resource: PRACTICAL_PERMISSIONS.attendance,
    action: 'create',
  })
  checkOut(@AuthUser() user: AuthSession['user'], @Body() dto: QrCheckOutDto) {
    return this.attendance.checkOut(user.id, dto);
  }

  @Post('sessions/:sessionId/trainer-verify')
  @Audit('UPDATE')
  @ApiOperation({
    summary:
      'Trainer verifies practical attendance and records trainer GPS coordinates',
  })
  @ApiParam({ name: 'sessionId' })
  @RequirePermission({
    resource: PRACTICAL_PERMISSIONS.attendance,
    action: 'update',
  })
  trainerVerify(
    @AuthUser() user: AuthSession['user'],
    @Param('sessionId', ParseUuidPipe) sessionId: string,
    @Body() dto: TrainerVerifyAttendanceDto,
  ) {
    return this.attendance.trainerVerifyAttendance(
      sessionId,
      user.id,
      dto,
      canApproveAttendanceCorrections(user),
    );
  }

  @Post('sessions/:sessionId/early-termination')
  @Audit('UPDATE')
  @ApiOperation({
    summary:
      'Record early session termination with reason and preserve actual duration',
  })
  @ApiParam({ name: 'sessionId' })
  @RequirePermission({
    resource: PRACTICAL_PERMISSIONS.attendance,
    action: 'update',
  })
  terminateEarly(
    @AuthUser() user: AuthSession['user'],
    @Param('sessionId', ParseUuidPipe) sessionId: string,
    @Body() dto: EarlyTerminationDto,
  ) {
    return this.attendance.terminateSessionEarly(
      sessionId,
      user.id,
      dto,
      canApproveAttendanceCorrections(user),
    );
  }

  @Post('records/:recordId/corrections')
  @Audit('CREATE')
  @ApiOperation({
    summary:
      'Submit an attendance correction request while preserving the original record',
  })
  @ApiParam({ name: 'recordId' })
  @RequirePermission({
    resource: PRACTICAL_PERMISSIONS.attendance,
    action: 'update',
  })
  submitCorrection(
    @AuthUser() user: AuthSession['user'],
    @Param('recordId', ParseUuidPipe) recordId: string,
    @Body() dto: CreateAttendanceCorrectionDto,
  ) {
    return this.attendance.submitCorrectionRequest(
      recordId,
      user.id,
      dto,
      canApproveAttendanceCorrections(user),
    );
  }

  @Get('corrections')
  @ApiOperation({ summary: 'List attendance correction requests' })
  @RequirePermission({
    resource: PRACTICAL_PERMISSIONS.attendance,
    action: 'list',
  })
  listCorrections(@AuthUser() user: AuthSession['user']) {
    return this.attendance.listCorrectionRequests(
      user.id,
      canViewAllAttendance(user),
    );
  }

  @Patch('corrections/:correctionId/decide')
  @Audit('REVIEW')
  @ApiOperation({
    summary:
      'Approve or reject an attendance correction request (Registrar/Admin)',
  })
  @ApiParam({ name: 'correctionId' })
  @RequirePermission({
    resource: PRACTICAL_PERMISSIONS.attendance,
    action: 'approve',
  })
  decideCorrection(
    @AuthUser() user: AuthSession['user'],
    @Param('correctionId', ParseUuidPipe) correctionId: string,
    @Body() dto: DecideAttendanceCorrectionDto,
  ) {
    return this.attendance.decideCorrectionRequest(correctionId, user.id, dto);
  }

  @Get('records')
  @ApiOperation({ summary: 'List practical attendance records' })
  @ApiOkResponse({ description: 'Paginated attendance records' })
  @RequirePermission({
    resource: PRACTICAL_PERMISSIONS.attendance,
    action: 'list',
  })
  listRecords(
    @AuthUser() user: AuthSession['user'],
    @Query() query: ListAttendanceQueryDto,
  ) {
    return this.attendance.listRecords(
      user.id,
      query,
      canViewAllAttendance(user),
    );
  }

  @Get('dashboards/registrar')
  @ApiOperation({
    summary:
      'Registrar attendance dashboard (late arrivals, absences, early terminations, pending corrections)',
  })
  @RequirePermission({
    resource: PRACTICAL_PERMISSIONS.attendance,
    action: 'approve',
  })
  registrarDashboard() {
    return this.attendance.getRegistrarDashboard();
  }

  @Get('dashboards/management')
  @ApiOperation({
    summary:
      'Management attendance statistics and completion report (Management/Registrar/Admin)',
  })
  @ApiQuery({ name: 'from', required: false })
  @ApiQuery({ name: 'to', required: false })
  @RequirePermission({
    resource: PRACTICAL_PERMISSIONS.attendance,
    action: 'export',
  })
  managementDashboard(@Query('from') from?: string, @Query('to') to?: string) {
    return this.attendance.getManagementDashboard(from, to);
  }

  @Get('dashboards/trainer')
  @ApiOperation({ summary: 'Trainer attendance dashboard' })
  @RequirePermission({
    resource: PRACTICAL_PERMISSIONS.attendance,
    action: 'read',
  })
  trainerDashboard(@AuthUser() user: AuthSession['user']) {
    return this.attendance.getTrainerDashboard(user.id);
  }

  @Get('dashboards/student')
  @ApiOperation({ summary: 'Student attendance dashboard' })
  @RequirePermission({
    resource: PRACTICAL_PERMISSIONS.attendance,
    action: 'read',
  })
  studentDashboard(@AuthUser() user: AuthSession['user']) {
    return this.attendance.getStudentDashboard(user.id);
  }
}
