import {
  Body,
  Controller,
  ForbiddenException,
  Get,
  Param,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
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
  canManageExams,
  canViewAllExamResults,
  LEARNING_PERMISSIONS,
} from '../shared/learning.constants';
import {
  ListAllExamAttemptsQueryDto,
  ListExamAttemptsQueryDto,
} from './dto/list-exam-attempts-query.dto';
import { SubmitExamAttemptDto } from './dto/submit-exam-attempt.dto';
import { ExamAttemptService } from './exam-attempt.service';

@ApiTags('Learning — Mock Exam Attempts')
@ApiBearerAuth('access-token')
@ApiStandardAuthResponses()
@UseGuards(PermissionGuard)
@Controller('learning')
export class ExamAttemptController {
  constructor(private readonly attempts: ExamAttemptService) {}

  @Post('exams/:examId/attempts')
  @Audit({ action: 'CREATE', includeBody: false })
  @ApiOperation({
    summary:
      'Start a mock exam attempt with shuffled questions and options (no answer keys)',
  })
  @ApiParam({ name: 'examId' })
  @ApiCreatedResponse({ description: 'Started mock exam attempt' })
  @RequirePermission({
    resource: LEARNING_PERMISSIONS.examAttempts,
    action: 'create',
  })
  start(
    @AuthUser() user: AuthSession['user'],
    @Param('examId', ParseUuidPipe) examId: string,
  ) {
    return this.attempts.startAttempt(user.id, examId);
  }

  @Get('exams/:examId/attempts/active')
  @ApiOperation({
    summary: "Retrieve the authenticated trainee's active attempt for an exam",
  })
  @ApiParam({ name: 'examId' })
  @ApiOkResponse({ description: 'Active in-progress attempt without answers' })
  @RequirePermission({
    resource: LEARNING_PERMISSIONS.examAttempts,
    action: 'read',
  })
  getActive(
    @AuthUser() user: AuthSession['user'],
    @Param('examId', ParseUuidPipe) examId: string,
  ) {
    return this.attempts.getActiveAttempt(user.id, examId);
  }

  @Get('exam-attempts')
  @ApiOperation({
    summary: 'Staff list of recent exam attempts across trainees, newest first',
  })
  @ApiOkResponse({ description: 'Paginated exam attempts' })
  @RequirePermission({
    resource: LEARNING_PERMISSIONS.examAttempts,
    action: 'list',
  })
  listAll(
    @AuthUser() user: AuthSession['user'],
    @Query() query: ListAllExamAttemptsQueryDto,
  ) {
    if (!canViewAllExamResults(user)) {
      throw new ForbiddenException('You can only list your own exam attempts');
    }
    return this.attempts.listAll(query);
  }

  @Get('exam-attempts/me')
  @ApiOperation({
    summary: "List the authenticated trainee's mock exam attempt history",
  })
  @ApiOkResponse({ description: 'Paginated exam attempt history' })
  @RequirePermission({
    resource: LEARNING_PERMISSIONS.examAttempts,
    action: 'list',
  })
  myHistory(
    @AuthUser() user: AuthSession['user'],
    @Query() query: ListExamAttemptsQueryDto,
  ) {
    return this.attempts.getMyHistory(user.id, query);
  }

  @Get('exam-attempts/:attemptId')
  @ApiOperation({
    summary:
      'Get an exam attempt (owner or staff; answer keys omitted while IN_PROGRESS)',
  })
  @ApiParam({ name: 'attemptId' })
  @RequirePermission({
    resource: LEARNING_PERMISSIONS.examAttempts,
    action: 'read',
  })
  getById(
    @AuthUser() user: AuthSession['user'],
    @Param('attemptId', ParseUuidPipe) attemptId: string,
  ) {
    return this.attempts.getAttemptById(
      user.id,
      attemptId,
      canManageExams(user),
    );
  }

  @Post('exam-attempts/:attemptId/submit')
  @Audit({ action: 'UPDATE', includeBody: false })
  @ApiOperation({
    summary:
      'Submit answers for an active attempt and compute score server-side',
  })
  @ApiParam({ name: 'attemptId' })
  @ApiCreatedResponse({ description: 'Scored exam attempt result' })
  @RequirePermission({
    resource: LEARNING_PERMISSIONS.examAttempts,
    action: 'update',
  })
  submit(
    @AuthUser() user: AuthSession['user'],
    @Param('attemptId', ParseUuidPipe) attemptId: string,
    @Body() dto: SubmitExamAttemptDto,
  ) {
    return this.attempts.submitAttempt(user.id, attemptId, dto);
  }

  @Get('exam-attempts/:attemptId/result')
  @ApiOperation({
    summary:
      'Get the graded result of a submitted exam attempt (owner or staff)',
  })
  @ApiParam({ name: 'attemptId' })
  @RequirePermission({
    resource: LEARNING_PERMISSIONS.examAttempts,
    action: 'read',
  })
  getResult(
    @AuthUser() user: AuthSession['user'],
    @Param('attemptId', ParseUuidPipe) attemptId: string,
  ) {
    return this.attempts.getResult(user.id, attemptId, canManageExams(user));
  }

  @Get('trainees/:traineeProfileId/exam-attempts')
  @ApiOperation({
    summary:
      "Staff view of a trainee's mock exam history (trainees may read only their own)",
  })
  @ApiParam({ name: 'traineeProfileId' })
  @RequirePermission({
    resource: LEARNING_PERMISSIONS.examAttempts,
    action: 'read',
  })
  traineeHistory(
    @AuthUser() user: AuthSession['user'],
    @Param('traineeProfileId', ParseUuidPipe) traineeProfileId: string,
    @Query() query: ListExamAttemptsQueryDto,
  ) {
    return this.attempts.getTraineeHistory(
      user.id,
      traineeProfileId,
      canViewAllExamResults(user),
      query,
    );
  }
}
