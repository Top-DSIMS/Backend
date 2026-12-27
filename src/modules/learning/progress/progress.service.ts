import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  ContentPublishStatus,
  Prisma,
} from '../../../../prisma/generated/client';
import { PrismaService } from '../../../prisma/prisma.service';
import { LearningAccessService } from '../shared/learning-access.service';
import { MyProgressQueryDto } from './dto/my-progress-query.dto';

const progressInclude = {
  lesson: {
    select: {
      id: true,
      title: true,
      moduleId: true,
      module: {
        select: {
          id: true,
          title: true,
          courseId: true,
          course: { select: { id: true, title: true } },
        },
      },
    },
  },
} satisfies Prisma.LessonProgressInclude;

type ProgressRow = Prisma.LessonProgressGetPayload<{
  include: typeof progressInclude;
}>;

export interface CourseProgressSummary {
  courseId: string;
  courseTitle: string;
  totalLessons: number;
  completedLessons: number;
  startedLessons: number;
  completionPct: number;
  modules: Array<{
    moduleId: string;
    title: string;
    totalLessons: number;
    completedLessons: number;
    completionPct: number;
  }>;
  lessons: Array<{
    lessonId: string;
    title: string;
    moduleId: string;
    sortOrder: number;
    completed: boolean;
    progressPct: number;
    lastAccessedAt: Date | null;
    completedAt: Date | null;
  }>;
}

@Injectable()
export class ProgressService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: LearningAccessService,
  ) {}

  /** Records that the authenticated trainee opened a published lesson. Idempotent. */
  async startLesson(userId: string, lessonId: string) {
    const ctx = await this.access.requireTraineeLearningContext(userId);
    const profile = { id: ctx.traineeProfileId };
    const lesson = await this.loadPublishedLesson(lessonId);
    this.access.assertMaterialKindAccess(
      ctx,
      lesson.module.course.materialKind,
    );
    this.access.assertCategoryMatch(
      ctx,
      lesson.module.course.licenseCategory,
      lesson.module.course.licenseClass,
    );
    const now = new Date();

    return this.prisma.client.lessonProgress.upsert({
      where: {
        lessonId_traineeProfileId: {
          lessonId: lesson.id,
          traineeProfileId: profile.id,
        },
      },
      // Re-opening a completed lesson only refreshes the access timestamp.
      update: { lastAccessedAt: now },
      create: {
        lessonId: lesson.id,
        traineeProfileId: profile.id,
        completed: false,
        progressPct: 0,
        lastAccessedAt: now,
      },
      include: progressInclude,
    });
  }

  /** Marks a published lesson complete. Re-completing keeps the original completion time. */
  async completeLesson(userId: string, lessonId: string) {
    const ctx = await this.access.requireTraineeLearningContext(userId);
    const profile = { id: ctx.traineeProfileId };
    const lesson = await this.loadPublishedLesson(lessonId);
    this.access.assertMaterialKindAccess(
      ctx,
      lesson.module.course.materialKind,
    );
    this.access.assertCategoryMatch(
      ctx,
      lesson.module.course.licenseCategory,
      lesson.module.course.licenseClass,
    );
    const now = new Date();

    return this.prisma.client.$transaction(async (tx) => {
      const existing = await tx.lessonProgress.findUnique({
        where: {
          lessonId_traineeProfileId: {
            lessonId: lesson.id,
            traineeProfileId: profile.id,
          },
        },
      });

      if (existing?.completed) {
        return tx.lessonProgress.findUniqueOrThrow({
          where: { id: existing.id },
          include: progressInclude,
        });
      }

      return tx.lessonProgress.upsert({
        where: {
          lessonId_traineeProfileId: {
            lessonId: lesson.id,
            traineeProfileId: profile.id,
          },
        },
        update: {
          completed: true,
          progressPct: 100,
          completedAt: now,
          lastAccessedAt: now,
        },
        create: {
          lessonId: lesson.id,
          traineeProfileId: profile.id,
          completed: true,
          progressPct: 100,
          completedAt: now,
          lastAccessedAt: now,
        },
        include: progressInclude,
      });
    });
  }

  /** Paginated progress for the authenticated trainee, optionally scoped to one course. */
  async getMyProgress(userId: string, query: MyProgressQueryDto) {
    const profile = await this.requireTraineeProfile(userId);
    return this.findProgress(profile.id, query);
  }

  /** Progress summary + per-module breakdown for one course. */
  async getCourseProgress(
    userId: string,
    courseId: string,
  ): Promise<CourseProgressSummary> {
    const profile = await this.requireTraineeProfile(userId);

    const course = await this.prisma.client.course.findFirst({
      where: {
        id: courseId,
        deletedAt: null,
        status: ContentPublishStatus.PUBLISHED,
      },
      select: {
        id: true,
        title: true,
        modules: {
          where: { status: ContentPublishStatus.PUBLISHED },
          orderBy: { sortOrder: 'asc' },
          select: {
            id: true,
            title: true,
            lessons: {
              where: { status: ContentPublishStatus.PUBLISHED },
              orderBy: { sortOrder: 'asc' },
              select: { id: true, title: true, sortOrder: true },
            },
          },
        },
      },
    });

    if (!course) throw new NotFoundException('Course not found');

    const lessonIds = course.modules.flatMap((m) => m.lessons.map((l) => l.id));
    const progress = lessonIds.length
      ? await this.prisma.client.lessonProgress.findMany({
          where: {
            traineeProfileId: profile.id,
            lessonId: { in: lessonIds },
          },
        })
      : [];
    const progressByLesson = new Map(progress.map((p) => [p.lessonId, p]));

    let totalLessons = 0;
    let completedLessons = 0;
    let startedLessons = 0;

    const modules = course.modules.map((module) => {
      const moduleCompleted = module.lessons.filter(
        (l) => progressByLesson.get(l.id)?.completed,
      ).length;
      totalLessons += module.lessons.length;
      completedLessons += moduleCompleted;
      startedLessons += module.lessons.filter((l) =>
        progressByLesson.has(l.id),
      ).length;

      return {
        moduleId: module.id,
        title: module.title,
        totalLessons: module.lessons.length,
        completedLessons: moduleCompleted,
        completionPct: percentage(moduleCompleted, module.lessons.length),
      };
    });

    return {
      courseId: course.id,
      courseTitle: course.title,
      totalLessons,
      completedLessons,
      startedLessons,
      completionPct: percentage(completedLessons, totalLessons),
      modules,
      lessons: course.modules.flatMap((module) =>
        module.lessons.map((lesson) => {
          const row = progressByLesson.get(lesson.id);
          return {
            lessonId: lesson.id,
            title: lesson.title,
            moduleId: module.id,
            sortOrder: lesson.sortOrder,
            completed: row?.completed ?? false,
            progressPct: row?.progressPct ?? 0,
            lastAccessedAt: row?.lastAccessedAt ?? null,
            completedAt: row?.completedAt ?? null,
          };
        }),
      ),
    };
  }

  /**
   * Staff view of a trainee's persisted progress. Trainees may only read their own
   * progress unless they hold course-management permission.
   */
  async getTraineeProgress(
    actorUserId: string,
    traineeProfileId: string,
    canManage: boolean,
    query: MyProgressQueryDto,
  ) {
    const target = await this.prisma.client.traineeProfile.findUnique({
      where: { id: traineeProfileId },
      select: { id: true, userId: true },
    });
    if (!target) throw new NotFoundException('Trainee profile not found');

    if (!canManage && target.userId !== actorUserId) {
      throw new ForbiddenException(
        'You can only access your own learning progress',
      );
    }

    const result = await this.findProgress(target.id, query);
    return {
      traineeProfileId: target.id,
      ...result,
      summary: summarize(result.data),
    };
  }

  private async findProgress(
    traineeProfileId: string,
    query: MyProgressQueryDto,
  ) {
    const limit = Math.min(query.limit ?? 20, 100);
    const offset = query.offset ?? 0;

    const where: Prisma.LessonProgressWhereInput = {
      traineeProfileId,
      ...(query.courseId
        ? { lesson: { module: { courseId: query.courseId } } }
        : {}),
    };

    const [data, total] = await this.prisma.client.$transaction([
      this.prisma.client.lessonProgress.findMany({
        where,
        include: progressInclude,
        orderBy: [{ lastAccessedAt: 'desc' }, { updatedAt: 'desc' }],
        take: limit,
        skip: offset,
      }),
      this.prisma.client.lessonProgress.count({ where }),
    ]);

    return { data, total, limit, offset };
  }

  private async requireTraineeProfile(userId: string) {
    const profile = await this.prisma.client.traineeProfile.findUnique({
      where: { userId },
      select: { id: true, userId: true },
    });
    if (!profile) {
      throw new ForbiddenException(
        'A trainee profile is required to track learning progress',
      );
    }
    return profile;
  }

  /** Progress may only be recorded against content that a trainee can actually see. */
  private async loadPublishedLesson(lessonId: string) {
    const lesson = await this.prisma.client.lesson.findFirst({
      where: {
        id: lessonId,
        status: ContentPublishStatus.PUBLISHED,
        module: {
          status: ContentPublishStatus.PUBLISHED,
          course: {
            status: ContentPublishStatus.PUBLISHED,
            deletedAt: null,
          },
        },
      },
      select: {
        id: true,
        module: {
          select: {
            course: {
              select: {
                materialKind: true,
                licenseCategory: true,
                licenseClass: true,
              },
            },
          },
        },
      },
    });

    if (!lesson) {
      throw new NotFoundException('Lesson not found or not published');
    }
    return lesson;
  }
}

function percentage(completed: number, total: number): number {
  if (total <= 0) return 0;
  return Math.round((completed / total) * 100);
}

function summarize(rows: ProgressRow[]) {
  const completed = rows.filter((row) => row.completed).length;
  return {
    lessonsStarted: rows.length,
    lessonsCompleted: completed,
    completionPct: percentage(completed, rows.length),
  };
}
