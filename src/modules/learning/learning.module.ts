import { Module } from '@nestjs/common';
import { AuthModule } from '../../auth/auth.module';
import { PrismaModule } from '../../prisma/prisma.module';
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
import { ProgressController } from './progress/progress.controller';
import { ProgressService } from './progress/progress.service';
import { QuestionController } from './questions/question.controller';
import { QuestionService } from './questions/question.service';

/**
 * DSIMS Learning (LMS) domain: staff-authored courses, modules and lessons,
 * persisted trainee lesson progress, question bank, and mock exams.
 */
@Module({
  imports: [PrismaModule, PermissionModule, AuthModule],
  controllers: [
    CourseController,
    ModuleController,
    LessonController,
    ProgressController,
    QuestionController,
    ExamController,
    ExamAttemptController,
  ],
  providers: [
    CourseService,
    ModuleService,
    LessonService,
    ProgressService,
    QuestionService,
    ExamService,
    ExamAttemptService,
  ],
  exports: [
    CourseService,
    ModuleService,
    LessonService,
    ProgressService,
    QuestionService,
    ExamService,
    ExamAttemptService,
  ],
})
export class LearningModule {}
