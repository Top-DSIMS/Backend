import { Module, forwardRef } from '@nestjs/common';
import { AuthModule } from '../../auth/auth.module';
import { PrismaModule } from '../../prisma/prisma.module';
import { EnrollmentModule } from '../enrollment/enrollment.module';
import { PermissionModule } from '../permission/permission.module';
import { LessonController } from './content/lesson.controller';
import { LessonService } from './content/lesson.service';
import { ModuleController } from './content/module.controller';
import { ModuleService } from './content/module.service';
import { CourseController } from './courses/course.controller';
import { CourseService } from './courses/course.service';
import { ExamAttemptController } from './exams/exam-attempt.controller';
import { ExamAttemptService } from './exams/exam-attempt.service';
import { ExamController } from './exams/exam.controller';
import { ExamService } from './exams/exam.service';
import { LearningPerformanceController } from './performance/learning-performance.controller';
import { LearningPerformanceService } from './performance/learning-performance.service';
import { LearningPortalController } from './portal/learning-portal.controller';
import { LearningPortalService } from './portal/learning-portal.service';
import { ProgressController } from './progress/progress.controller';
import { ProgressService } from './progress/progress.service';
import { ResourceController } from './resources/resource.controller';
import { ResourceService } from './resources/resource.service';
import { ChecklistController } from './checklists/checklist.controller';
import { ChecklistService } from './checklists/checklist.service';
import { CertificateController } from './certificates/certificate.controller';
import { CertificateService } from './certificates/certificate.service';
import { PublicCertificateController } from './certificates/public-certificate.controller';
import { NotificationModule } from '../notification/notification.module';
import { OpsNotifyService } from '../operations/ops-notify.service';
import { PracticalAssessmentController } from './practical-assessments/practical-assessment.controller';
import { PracticalAssessmentService } from './practical-assessments/practical-assessment.service';
import { QuestionController } from './questions/question.controller';
import { QuestionService } from './questions/question.service';
import { LearningAccessService } from './shared/learning-access.service';

/**
 * DSIMS Learning (LMS) domain: staff-authored courses, modules and lessons,
 * persisted trainee lesson progress, question bank, mock exams,
 * competency checklists, and practical driving assessments.
 */
@Module({
  imports: [
    PrismaModule,
    PermissionModule,
    AuthModule,
    forwardRef(() => EnrollmentModule),
    NotificationModule,
  ],
  controllers: [
    CourseController,
    ModuleController,
    LessonController,
    ProgressController,
    QuestionController,
    ExamController,
    ExamAttemptController,
    ResourceController,
    LearningPortalController,
    LearningPerformanceController,
    ChecklistController,
    PracticalAssessmentController,
    CertificateController,
    PublicCertificateController,
  ],
  providers: [
    LearningAccessService,
    CourseService,
    ModuleService,
    LessonService,
    ProgressService,
    QuestionService,
    ExamService,
    ExamAttemptService,
    ResourceService,
    LearningPortalService,
    LearningPerformanceService,
    ChecklistService,
    PracticalAssessmentService,
    CertificateService,
    OpsNotifyService,
  ],
  exports: [
    LearningAccessService,
    CourseService,
    ModuleService,
    LessonService,
    ProgressService,
    QuestionService,
    ExamService,
    ExamAttemptService,
    ResourceService,
    LearningPortalService,
    LearningPerformanceService,
    ChecklistService,
    PracticalAssessmentService,
    CertificateService,
  ],
})
export class LearningModule {}
