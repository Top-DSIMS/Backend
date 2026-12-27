import {
  Controller,
  Get,
  Inject,
  Optional,
  Param,
  Post,
  Query,
  UseGuards,
  forwardRef,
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
  canManageLearning,
  LEARNING_PERMISSIONS,
} from '../shared/learning.constants';
import { EnrollmentTheoryService } from '../../enrollment/history/enrollment-theory.service';
import { MyProgressQueryDto } from './dto/my-progress-query.dto';
import { ProgressService } from './progress.service';

@ApiTags('Learning — Progress')
@ApiBearerAuth('access-token')
@ApiStandardAuthResponses()
@UseGuards(PermissionGuard)
@Controller('learning')
export class ProgressController {
  constructor(
    private readonly progress: ProgressService,
    @Optional()
    @Inject(forwardRef(() => EnrollmentTheoryService))
    private readonly theory?: EnrollmentTheoryService,
  ) {}

  @Post('lessons/:lessonId/start')
  @Audit('UPDATE')
  @ApiOperation({ summary: 'Record that the trainee started a lesson' })
  @ApiParam({ name: 'lessonId' })
  @ApiCreatedResponse({ description: 'Upserted lesson progress row' })
  @RequirePermission({
    resource: LEARNING_PERMISSIONS.progress,
    action: 'update',
  })
  start(
    @AuthUser() user: AuthSession['user'],
    @Param('lessonId', ParseUuidPipe) lessonId: string,
  ) {
    return this.progress.startLesson(user.id, lessonId);
  }

  @Post('lessons/:lessonId/complete')
  @Audit('UPDATE')
  @ApiOperation({ summary: 'Mark a lesson complete for the trainee' })
  @ApiParam({ name: 'lessonId' })
  @ApiCreatedResponse({ description: 'Completed lesson progress row' })
  @RequirePermission({
    resource: LEARNING_PERMISSIONS.progress,
    action: 'update',
  })
  async complete(
    @AuthUser() user: AuthSession['user'],
    @Param('lessonId', ParseUuidPipe) lessonId: string,
  ) {
    const result = await this.progress.completeLesson(user.id, lessonId);
    try {
      await this.theory?.tryAutoCompleteForUser(user.id);
    } catch {
      // Theory auto-complete must not fail lesson completion.
    }
    return result;
  }

  @Get('progress/me')
  @ApiOperation({ summary: "List the authenticated trainee's lesson progress" })
  @ApiOkResponse({ description: 'Paginated progress rows' })
  @RequirePermission({
    resource: LEARNING_PERMISSIONS.progress,
    action: 'read',
  })
  mine(
    @AuthUser() user: AuthSession['user'],
    @Query() query: MyProgressQueryDto,
  ) {
    return this.progress.getMyProgress(user.id, query);
  }

  @Get('progress/me/courses/:courseId')
  @ApiOperation({
    summary: 'Course completion percentage and per-module breakdown',
  })
  @ApiParam({ name: 'courseId' })
  @RequirePermission({
    resource: LEARNING_PERMISSIONS.progress,
    action: 'read',
  })
  courseProgress(
    @AuthUser() user: AuthSession['user'],
    @Param('courseId', ParseUuidPipe) courseId: string,
  ) {
    return this.progress.getCourseProgress(user.id, courseId);
  }

  @Get('trainees/:traineeProfileId/progress')
  @ApiOperation({
    summary:
      'Staff view of a trainee’s progress (trainees may read only their own)',
  })
  @ApiParam({ name: 'traineeProfileId' })
  @RequirePermission({
    resource: LEARNING_PERMISSIONS.progress,
    action: 'read',
  })
  traineeProgress(
    @AuthUser() user: AuthSession['user'],
    @Param('traineeProfileId', ParseUuidPipe) traineeProfileId: string,
    @Query() query: MyProgressQueryDto,
  ) {
    return this.progress.getTraineeProgress(
      user.id,
      traineeProfileId,
      canManageLearning(user),
      query,
    );
  }
}
