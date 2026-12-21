import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiQuery,
  ApiTags,
} from '@nestjs/swagger';
import { LicenseCategory } from '../../../../prisma/generated/client';
import type { AuthSession } from '../../../auth/auth.service';
import { AuthUser } from '../../../common/decorators/auth-user.decorator';
import { RequirePermission } from '../../../common/decorators/require-permission.decorator';
import { PermissionGuard } from '../../../common/guards/permission.guard';
import { ApiStandardAuthResponses } from '../../../common/swagger/standard-api-responses.decorator';
import {
  canManageExams,
  canManageLearning,
  LEARNING_PERMISSIONS,
} from '../shared/learning.constants';
import { LearningPerformanceService } from './learning-performance.service';

@ApiTags('Learning — Performance')
@ApiBearerAuth('access-token')
@ApiStandardAuthResponses()
@UseGuards(PermissionGuard)
@Controller('learning')
export class LearningPerformanceController {
  constructor(private readonly performance: LearningPerformanceService) {}

  @Get('exam-attempts/performance/me')
  @ApiOperation({
    summary: 'Trainee exam pass/fail history and topic performance',
  })
  @RequirePermission({
    resource: LEARNING_PERMISSIONS.examAttempts,
    action: 'read',
  })
  myExamPerformance(@AuthUser() user: AuthSession['user']) {
    return this.performance.myExamPerformance(user.id);
  }

  @Get('exam-attempts/performance')
  @ApiOperation({
    summary:
      'Management / theory-teacher exam performance summary (attempts, pass rate)',
  })
  @ApiQuery({ name: 'examId', required: false })
  @ApiQuery({ name: 'traineeProfileId', required: false })
  @ApiQuery({ name: 'licenseCategory', required: false, enum: LicenseCategory })
  @RequirePermission({
    resource: LEARNING_PERMISSIONS.examAttempts,
    action: 'list',
  })
  examPerformance(
    @AuthUser() user: AuthSession['user'],
    @Query('examId') examId?: string,
    @Query('traineeProfileId') traineeProfileId?: string,
    @Query('licenseCategory') licenseCategory?: LicenseCategory,
  ) {
    if (!canManageExams(user)) {
      return this.performance.myExamPerformance(user.id);
    }
    return this.performance.examPerformanceSummary({
      examId,
      traineeProfileId,
      licenseCategory,
    });
  }

  @Get('progress/performance')
  @ApiOperation({
    summary:
      'Management / theory-teacher lesson completion summary by trainee/course',
  })
  @ApiQuery({ name: 'courseId', required: false })
  @ApiQuery({ name: 'traineeProfileId', required: false })
  @RequirePermission({
    resource: LEARNING_PERMISSIONS.progress,
    action: 'list',
  })
  progressPerformance(
    @AuthUser() user: AuthSession['user'],
    @Query('courseId') courseId?: string,
    @Query('traineeProfileId') traineeProfileId?: string,
  ) {
    if (!canManageLearning(user) && !canManageExams(user)) {
      return {
        filters: { courseId, traineeProfileId },
        data: [],
        summary: { rows: 0, averageCompletionPct: null },
      };
    }
    return this.performance.progressPerformanceSummary({
      courseId,
      traineeProfileId,
    });
  }
}
