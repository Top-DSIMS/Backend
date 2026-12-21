import { Injectable } from '@nestjs/common';
import {
  ContentPublishStatus,
  ExamAttemptStatus,
  Prisma,
} from '../../../../prisma/generated/client';
import { PrismaService } from '../../../prisma/prisma.service';
import { LearningAccessService } from '../shared/learning-access.service';

@Injectable()
export class LearningPerformanceService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: LearningAccessService,
  ) {}

  async myExamPerformance(userId: string) {
    const ctx = await this.access.requireTraineeLearningContext(userId);
    const attempts = await this.prisma.client.examAttempt.findMany({
      where: {
        traineeProfileId: ctx.traineeProfileId,
        status: ExamAttemptStatus.SCORED,
      },
      include: {
        exam: {
          select: {
            id: true,
            title: true,
            licenseCategory: true,
            passThreshold: true,
          },
        },
      },
      orderBy: { scoredAt: 'desc' },
    });

    const total = attempts.length;
    const passed = attempts.filter((a) => a.passed).length;
    const scores = attempts
      .map((a) => (a.score != null ? Number(a.score) : null))
      .filter((s): s is number => s != null);
    const averageScore =
      scores.length === 0
        ? null
        : Number(
            (scores.reduce((sum, s) => sum + s, 0) / scores.length).toFixed(2),
          );

    const topicMap = new Map<
      string,
      { total: number; correct: number; incorrect: number }
    >();
    for (const attempt of attempts) {
      const breakdown = attempt.topicBreakdown as Array<{
        topic: string;
        total: number;
        correct: number;
        incorrect: number;
      }> | null;
      if (!Array.isArray(breakdown)) continue;
      for (const row of breakdown) {
        const current = topicMap.get(row.topic) ?? {
          total: 0,
          correct: 0,
          incorrect: 0,
        };
        current.total += row.total;
        current.correct += row.correct;
        current.incorrect += row.incorrect;
        topicMap.set(row.topic, current);
      }
    }

    return {
      traineeProfileId: ctx.traineeProfileId,
      enrollmentStatus: ctx.status,
      licenseCategory: ctx.licenseCategory,
      summary: {
        attempts: total,
        passed,
        failed: total - passed,
        passRate:
          total === 0 ? null : Number(((passed / total) * 100).toFixed(2)),
        averageScore,
      },
      topicPerformance: Array.from(topicMap.entries()).map(
        ([topic, stats]) => ({
          topic,
          ...stats,
          percentage:
            stats.total === 0
              ? 0
              : Number(((stats.correct / stats.total) * 100).toFixed(2)),
        }),
      ),
      recentAttempts: attempts.slice(0, 10).map((a) => ({
        id: a.id,
        examId: a.examId,
        examTitle: a.exam.title,
        score: a.score != null ? Number(a.score) : null,
        passed: a.passed,
        scoredAt: a.scoredAt,
      })),
    };
  }

  async examPerformanceSummary(filters: {
    examId?: string;
    traineeProfileId?: string;
    licenseCategory?: string;
  }) {
    const where: Prisma.ExamAttemptWhereInput = {
      status: ExamAttemptStatus.SCORED,
      ...(filters.examId ? { examId: filters.examId } : {}),
      ...(filters.traineeProfileId
        ? { traineeProfileId: filters.traineeProfileId }
        : {}),
      ...(filters.licenseCategory
        ? { exam: { licenseCategory: filters.licenseCategory as never } }
        : {}),
    };

    const attempts = await this.prisma.client.examAttempt.findMany({
      where,
      select: {
        score: true,
        passed: true,
        examId: true,
        traineeProfileId: true,
        exam: { select: { title: true, licenseCategory: true } },
      },
    });

    const total = attempts.length;
    const passed = attempts.filter((a) => a.passed).length;
    const scores = attempts
      .map((a) => (a.score != null ? Number(a.score) : null))
      .filter((s): s is number => s != null);

    return {
      filters,
      summary: {
        attempts: total,
        passed,
        failed: total - passed,
        passRate:
          total === 0 ? null : Number(((passed / total) * 100).toFixed(2)),
        averageScore:
          scores.length === 0
            ? null
            : Number(
                (scores.reduce((sum, s) => sum + s, 0) / scores.length).toFixed(
                  2,
                ),
              ),
      },
    };
  }

  async progressPerformanceSummary(filters: {
    courseId?: string;
    traineeProfileId?: string;
  }) {
    const courses = await this.prisma.client.course.findMany({
      where: {
        deletedAt: null,
        status: ContentPublishStatus.PUBLISHED,
        ...(filters.courseId ? { id: filters.courseId } : {}),
      },
      select: {
        id: true,
        title: true,
        licenseCategory: true,
        modules: {
          where: { status: ContentPublishStatus.PUBLISHED },
          select: {
            lessons: {
              where: { status: ContentPublishStatus.PUBLISHED },
              select: { id: true },
            },
          },
        },
      },
    });

    const profiles = filters.traineeProfileId
      ? [{ id: filters.traineeProfileId }]
      : await this.prisma.client.traineeProfile.findMany({
          where: { deletedAt: null },
          select: { id: true },
          take: 200,
        });

    const rows = [];
    for (const course of courses) {
      const lessonIds = course.modules.flatMap((m) =>
        m.lessons.map((l) => l.id),
      );
      const totalLessons = lessonIds.length;
      for (const profile of profiles) {
        const completed =
          totalLessons === 0
            ? 0
            : await this.prisma.client.lessonProgress.count({
                where: {
                  traineeProfileId: profile.id,
                  lessonId: { in: lessonIds },
                  completed: true,
                },
              });
        rows.push({
          courseId: course.id,
          courseTitle: course.title,
          licenseCategory: course.licenseCategory,
          traineeProfileId: profile.id,
          totalLessons,
          completedLessons: completed,
          completionPct:
            totalLessons === 0
              ? 0
              : Number(((completed / totalLessons) * 100).toFixed(2)),
        });
      }
    }

    return {
      filters,
      data: rows,
      summary: {
        rows: rows.length,
        averageCompletionPct:
          rows.length === 0
            ? null
            : Number(
                (
                  rows.reduce((sum, r) => sum + r.completionPct, 0) /
                  rows.length
                ).toFixed(2),
              ),
      },
    };
  }
}
