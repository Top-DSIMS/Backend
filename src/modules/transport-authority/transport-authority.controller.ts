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
  ApiQuery,
  ApiTags,
} from '@nestjs/swagger';
import { ApiStandardAuthResponses } from '../../common/swagger/standard-api-responses.decorator';
import { AuthUser } from '../../common/decorators/auth-user.decorator';
import { RequirePermission } from '../../common/decorators/require-permission.decorator';
import { PermissionGuard } from '../../common/guards/permission.guard';
import { ParseUuidPipe } from '../../common/pipes/parse-uuid.pipe';
import type { AuthSession } from '../../auth/auth.service';
import { TransportAuthorityService } from './transport-authority.service';
import { CreateTransportAuthoritySubmissionDto } from './dto/create-transport-authority-submission.dto';
import { UpdateTransportAuthoritySubmissionDto } from './dto/update-transport-authority-submission.dto';
import { UpdateSubmissionStudentDto } from './dto/update-submission-student.dto';
import { ListSubmissionsQueryDto } from './dto/list-submissions-query.dto';

@ApiTags('Transport Authority')
@ApiBearerAuth('access-token')
@ApiStandardAuthResponses()
@UseGuards(PermissionGuard)
@Controller('transport-authority')
export class TransportAuthorityController {
  constructor(private readonly service: TransportAuthorityService) {}

  @Get('registered-students')
  @ApiOperation({
    summary: 'List students registered for driving license training',
  })
  @ApiQuery({ name: 'branchId', required: false })
  @RequirePermission({
    resource: 'transport-authority:submissions',
    action: 'list',
  })
  registeredStudents(@Query('branchId') branchId?: string) {
    return this.service.listRegisteredStudents(branchId);
  }

  @Get('registered-students/export')
  @ApiOperation({
    summary:
      'Export registered student information for the transport authority',
  })
  @RequirePermission({
    resource: 'transport-authority:submissions',
    action: 'export',
  })
  async exportRegistered(
    @Query('branchId') branchId?: string,
    @Query('format') format = 'CSV',
  ) {
    const file = await this.service.exportRegisteredStudents(
      branchId,
      format.toUpperCase(),
    );
    return new StreamableFile(file.body, {
      type: file.contentType,
      disposition: `attachment; filename="${file.fileName}"`,
    });
  }

  @Get('qualified-students')
  @ApiOperation({
    summary: 'List students qualified for national exam submission',
  })
  @ApiQuery({ name: 'branchId', required: false })
  @RequirePermission({
    resource: 'transport-authority:submissions',
    action: 'list',
  })
  qualifiedStudents(@Query('branchId') branchId?: string) {
    return this.service.listQualifiedStudents(branchId);
  }

  @Get('qualified-students/export')
  @ApiOperation({
    summary: 'Export qualified students for the transport authority',
  })
  @RequirePermission({
    resource: 'transport-authority:submissions',
    action: 'export',
  })
  async exportQualified(
    @Query('branchId') branchId?: string,
    @Query('format') format = 'CSV',
  ) {
    const file = await this.service.exportQualifiedStudents(
      branchId,
      format.toUpperCase(),
    );
    return new StreamableFile(file.body, {
      type: file.contentType,
      disposition: `attachment; filename="${file.fileName}"`,
    });
  }

  @Post('submissions')
  @ApiOperation({ summary: 'Create a transport authority submission' })
  @RequirePermission({
    resource: 'transport-authority:submissions',
    action: 'create',
  })
  create(
    @Body() dto: CreateTransportAuthoritySubmissionDto,
    @AuthUser() user: AuthSession['user'],
  ) {
    return this.service.createSubmission(dto, user.id);
  }

  @Get('submissions')
  @ApiOperation({ summary: 'List transport authority submissions' })
  @RequirePermission({
    resource: 'transport-authority:submissions',
    action: 'list',
  })
  list(@Query() query: ListSubmissionsQueryDto) {
    return this.service.findSubmissions({
      limit: query.limit ?? 20,
      offset: query.offset ?? 0,
      status: query.status,
      branchId: query.branchId,
    });
  }

  @Get('submissions/:id')
  @ApiOperation({ summary: 'Get a transport authority submission by ID' })
  @ApiParam({ name: 'id', description: 'Submission UUID' })
  @RequirePermission({
    resource: 'transport-authority:submissions',
    action: 'read',
  })
  get(@Param('id', ParseUuidPipe) id: string) {
    return this.service.findSubmissionById(id);
  }

  @Patch('submissions/:id')
  @ApiOperation({ summary: 'Update a transport authority submission' })
  @ApiParam({ name: 'id', description: 'Submission UUID' })
  @RequirePermission({
    resource: 'transport-authority:submissions',
    action: 'update',
  })
  update(
    @Param('id', ParseUuidPipe) id: string,
    @Body() dto: UpdateTransportAuthoritySubmissionDto,
  ) {
    return this.service.updateSubmission(id, dto);
  }

  @Delete('submissions/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Delete a transport authority submission' })
  @ApiParam({ name: 'id', description: 'Submission UUID' })
  @RequirePermission({
    resource: 'transport-authority:submissions',
    action: 'delete',
  })
  delete(@Param('id', ParseUuidPipe) id: string) {
    return this.service.deleteSubmission(id);
  }

  @Patch('submissions/:id/students/:studentId')
  @ApiOperation({ summary: 'Update a submission student exam result' })
  @ApiParam({ name: 'id', description: 'Submission UUID' })
  @ApiParam({ name: 'studentId', description: 'Submission student UUID' })
  @RequirePermission({
    resource: 'transport-authority:submissions',
    action: 'update',
  })
  updateStudent(
    @Param('id', ParseUuidPipe) id: string,
    @Param('studentId', ParseUuidPipe) studentId: string,
    @Body() dto: UpdateSubmissionStudentDto,
  ) {
    return this.service.updateStudent(id, studentId, dto);
  }

  @Get('submissions/:id/export')
  @ApiOperation({ summary: 'Export a transport authority submission' })
  @ApiParam({ name: 'id', description: 'Submission UUID' })
  @RequirePermission({
    resource: 'transport-authority:submissions',
    action: 'export',
  })
  async export(@Param('id', ParseUuidPipe) id: string) {
    const file = await this.service.exportSubmissionCsv(id);
    return new StreamableFile(file.body, {
      type: file.contentType,
      disposition: `attachment; filename="${file.fileName}"`,
    });
  }

  @Post('submissions/:id/email')
  @ApiOperation({ summary: 'Email a submission to the transport authority' })
  @RequirePermission({
    resource: 'transport-authority:submissions',
    action: 'update',
  })
  email(@Param('id', ParseUuidPipe) id: string) {
    return this.service.emailSubmission(id);
  }
}
