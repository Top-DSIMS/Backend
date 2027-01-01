import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiConflictResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
} from '@nestjs/swagger';
import { RequirePermission } from '../../../common/decorators/require-permission.decorator';
import { PermissionGuard } from '../../../common/guards/permission.guard';
import { Audit } from '../../../common/interceptors/audit-log.interceptor';
import { ParseUuidPipe } from '../../../common/pipes/parse-uuid.pipe';
import { ApiStandardAuthResponses } from '../../../common/swagger/standard-api-responses.decorator';
import { ListStudentsQueryDto, UpdateStudentDto } from './dto/student.dto';
import { TraineeProfileService } from './trainee-profile.service';

@ApiTags('Students')
@ApiBearerAuth('access-token')
@ApiStandardAuthResponses()
@UseGuards(PermissionGuard)
@Controller('students')
export class StudentController {
  constructor(private readonly profiles: TraineeProfileService) {}

  @Get()
  @ApiOperation({ summary: 'List students (Registrar and Management)' })
  @ApiOkResponse({ description: '{ data, total, limit, offset }' })
  @RequirePermission({ resource: 'enrollment:students', action: 'list' })
  list(@Query() query: ListStudentsQueryDto) {
    return this.profiles.listStudents(query);
  }

  @Get(':traineeProfileId')
  @ApiOperation({ summary: 'Get a student with their enrollments' })
  @ApiParam({ name: 'traineeProfileId', description: 'Trainee profile UUID' })
  @ApiNotFoundResponse({ description: 'Student not found' })
  @RequirePermission({ resource: 'enrollment:students', action: 'read' })
  get(@Param('traineeProfileId', ParseUuidPipe) traineeProfileId: string) {
    return this.profiles.getStudent(traineeProfileId);
  }

  @Patch(':traineeProfileId')
  @Audit({
    action: 'UPDATE',
    resourceIdParam: 'traineeProfileId',
    entityType: 'TraineeProfile',
  })
  @ApiOperation({
    summary:
      'Correct a student name, contact or identity details (not enrollment status)',
  })
  @ApiParam({ name: 'traineeProfileId', description: 'Trainee profile UUID' })
  @ApiNotFoundResponse({ description: 'Student not found' })
  @ApiConflictResponse({
    description: 'Identity number or phone number belongs to someone else',
  })
  @RequirePermission({ resource: 'enrollment:students', action: 'update' })
  update(
    @Param('traineeProfileId', ParseUuidPipe) traineeProfileId: string,
    @Body() dto: UpdateStudentDto,
  ) {
    return this.profiles.updateStudent(traineeProfileId, dto);
  }
}
