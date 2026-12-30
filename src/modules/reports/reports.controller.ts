import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Query,
  StreamableFile,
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
import { ReportsService } from './reports.service';
import { RunReportDto } from './dto/run-report.dto';
import { CreateReportScheduleDto } from './dto/create-report-schedule.dto';
import { UpdateReportScheduleDto } from './dto/update-report-schedule.dto';
import { ListReportRunsQueryDto } from './dto/list-report-runs-query.dto';
import { ListReportSchedulesQueryDto } from './dto/list-report-schedules-query.dto';

@ApiTags('Reports')
@ApiBearerAuth('access-token')
@ApiStandardAuthResponses()
@UseGuards(PermissionGuard)
@Controller('reports')
export class ReportsController {
  constructor(private readonly service: ReportsService) {}

  // ── Dashboards ─────────────────────────────────────────────────────────────

  @Get('dashboard/me')
  @ApiOperation({
    summary: 'Dashboard for the authenticated trainer, student, or staff user',
  })
  @RequirePermission({ resource: 'report:dashboard', action: 'read' })
  myDashboard(@AuthUser() user: AuthSession['user']) {
    return this.service.myDashboard(user.id);
  }

  @Get('dashboard/management')
  @ApiOperation({ summary: 'Management dashboard aggregates' })
  @RequirePermission({ resource: 'report:dashboard', action: 'read' })
  managementDashboard() {
    return this.service.managementDashboard();
  }

  @Get('dashboard/registrar')
  @ApiOperation({ summary: 'Registrar dashboard aggregates' })
  @RequirePermission({ resource: 'report:dashboard', action: 'read' })
  registrarDashboard() {
    return this.service.registrarDashboard();
  }

  @Get('dashboard/trainer/:trainerProfileId')
  @ApiOperation({ summary: 'Trainer dashboard aggregates' })
  @ApiParam({ name: 'trainerProfileId', description: 'Trainer profile UUID' })
  @RequirePermission({ resource: 'report:dashboard', action: 'read' })
  trainerDashboard(
    @AuthUser() user: AuthSession['user'],
    @Param('trainerProfileId', ParseUuidPipe) id: string,
  ) {
    const canViewAll = Boolean(
      user.permissions['report:runs']?.includes('list') ||
      user.permissions['enrollment:enrollments']?.includes('approve') ||
      user.role === 'ADMIN' ||
      user.role === 'SUPER_ADMIN',
    );
    return this.service.trainerDashboard(id, user.id, canViewAll);
  }

  @Get('dashboard/student/:traineeProfileId')
  @ApiOperation({ summary: 'Student dashboard aggregates' })
  @ApiParam({ name: 'traineeProfileId', description: 'Trainee profile UUID' })
  @RequirePermission({ resource: 'report:dashboard', action: 'read' })
  studentDashboard(
    @AuthUser() user: AuthSession['user'],
    @Param('traineeProfileId', ParseUuidPipe) id: string,
  ) {
    const canViewAll = Boolean(
      user.permissions['report:runs']?.includes('list') ||
      user.permissions['enrollment:enrollments']?.includes('approve') ||
      user.role === 'ADMIN' ||
      user.role === 'SUPER_ADMIN',
    );
    return this.service.studentDashboard(id, user.id, canViewAll);
  }

  // ── Report runs ────────────────────────────────────────────────────────────

  @Post('run')
  @ApiOperation({ summary: 'Run a report and store the result' })
  @RequirePermission({ resource: 'report:runs', action: 'create' })
  run(@Body() dto: RunReportDto, @AuthUser() user: AuthSession['user']) {
    return this.service.runReport(dto.reportType, dto, user.id);
  }

  @Get('runs')
  @ApiOperation({ summary: 'List report runs' })
  @RequirePermission({ resource: 'report:runs', action: 'list' })
  listRuns(@Query() query: ListReportRunsQueryDto) {
    return this.service.findRuns({
      limit: query.limit ?? 20,
      offset: query.offset ?? 0,
      reportType: query.reportType,
      status: query.status,
    });
  }

  @Get('runs/:id')
  @ApiOperation({ summary: 'Get a report run by ID' })
  @ApiParam({ name: 'id', description: 'Report run UUID' })
  @RequirePermission({ resource: 'report:runs', action: 'read' })
  getRun(@Param('id', ParseUuidPipe) id: string) {
    return this.service.findRunById(id);
  }

  @Get('runs/:id/export')
  @ApiOperation({ summary: 'Export a report run as PDF, Excel or CSV' })
  @RequirePermission({ resource: 'report:runs', action: 'export' })
  async exportRun(
    @Param('id', ParseUuidPipe) id: string,
    @Query('format') format = 'CSV',
  ) {
    const file = await this.service.exportRun(
      id,
      format.toUpperCase() as 'PDF' | 'CSV' | 'EXCEL' | 'JSON',
    );
    return new StreamableFile(file.body, {
      type: file.contentType,
      disposition: `attachment; filename="${file.fileName}"`,
    });
  }

  @Get('students/export')
  @ApiOperation({ summary: 'Export registered student information' })
  @RequirePermission({ resource: 'report:runs', action: 'export' })
  async exportStudents(@Query('format') format = 'CSV') {
    const file = await this.service.exportStudents(
      format.toUpperCase() as 'PDF' | 'CSV' | 'EXCEL' | 'JSON',
    );
    return new StreamableFile(file.body, {
      type: file.contentType,
      disposition: `attachment; filename="${file.fileName}"`,
    });
  }

  @Get('students/qualified/export')
  @ApiOperation({
    summary: 'Export qualified students for the transport authority',
  })
  @RequirePermission({ resource: 'report:runs', action: 'export' })
  async exportQualifiedStudents(@Query('format') format = 'CSV') {
    const file = await this.service.exportQualifiedStudents(
      format.toUpperCase() as 'PDF' | 'CSV' | 'EXCEL' | 'JSON',
    );
    return new StreamableFile(file.body, {
      type: file.contentType,
      disposition: `attachment; filename="${file.fileName}"`,
    });
  }

  // ── Schedules ──────────────────────────────────────────────────────────────

  @Post('schedules')
  @ApiOperation({ summary: 'Create a report schedule' })
  @RequirePermission({ resource: 'report:schedules', action: 'create' })
  createSchedule(
    @Body() dto: CreateReportScheduleDto,
    @AuthUser() user: AuthSession['user'],
  ) {
    return this.service.createSchedule(dto, user.id);
  }

  @Get('schedules')
  @ApiOperation({ summary: 'List report schedules' })
  @RequirePermission({ resource: 'report:schedules', action: 'list' })
  listSchedules(@Query() query: ListReportSchedulesQueryDto) {
    return this.service.findSchedules({
      limit: query.limit ?? 20,
      offset: query.offset ?? 0,
      reportType: query.reportType,
      isActive: query.isActive,
    });
  }

  @Patch('schedules/:id')
  @ApiOperation({ summary: 'Update a report schedule' })
  @ApiParam({ name: 'id', description: 'Report schedule UUID' })
  @RequirePermission({ resource: 'report:schedules', action: 'update' })
  updateSchedule(
    @Param('id', ParseUuidPipe) id: string,
    @Body() dto: UpdateReportScheduleDto,
  ) {
    return this.service.updateSchedule(id, dto);
  }

  @Delete('schedules/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Delete a report schedule' })
  @ApiParam({ name: 'id', description: 'Report schedule UUID' })
  @RequirePermission({ resource: 'report:schedules', action: 'delete' })
  deleteSchedule(@Param('id', ParseUuidPipe) id: string) {
    return this.service.deleteSchedule(id);
  }
}
