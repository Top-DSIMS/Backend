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
import { ProgressController } from './progress/progress.controller';
import { ProgressService } from './progress/progress.service';

/**
 * DSIMS Learning (LMS) domain: staff-authored courses, modules and lessons plus
 * persisted trainee lesson progress and course completion tracking.
 */
@Module({
  imports: [PrismaModule, PermissionModule, AuthModule],
  controllers: [
    CourseController,
    ModuleController,
    LessonController,
    ProgressController,
  ],
  providers: [CourseService, ModuleService, LessonService, ProgressService],
  exports: [CourseService, ModuleService, LessonService, ProgressService],
})
export class LearningModule {}
