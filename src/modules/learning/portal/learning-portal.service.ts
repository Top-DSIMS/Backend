import { Injectable } from '@nestjs/common';
import {
  ContentPublishStatus,
  LearningMaterialKind,
} from '../../../../prisma/generated/client';
import { PrismaService } from '../../../prisma/prisma.service';
import { canAccessOfficialTheory } from '../shared/enrollment-access';
import { LearningAccessService } from '../shared/learning-access.service';

@Injectable()
export class LearningPortalService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: LearningAccessService,
  ) {}

  async getPortal(userId: string) {
    const ctx = await this.access.requireTraineeLearningContext(userId);
    const introOnly = !canAccessOfficialTheory(ctx.status);

    const resources = await this.prisma.client.resourceLibraryItem.findMany({
      where: {
        status: ContentPublishStatus.PUBLISHED,
        OR: [
          { licenseCategory: ctx.licenseCategory },
          { licenseCategory: null },
        ],
      },
      orderBy: { createdAt: 'desc' },
    });

    const visibleResources = resources.filter((r) =>
      this.access.isResourceVisible(ctx, r),
    );

    const courses = await this.prisma.client.course.findMany({
      where: {
        deletedAt: null,
        status: ContentPublishStatus.PUBLISHED,
        licenseCategory: ctx.licenseCategory,
        ...(introOnly
          ? {
              materialKind: {
                in: [
                  LearningMaterialKind.INTRO_CARD,
                  LearningMaterialKind.THEORY_TIP,
                ],
              },
            }
          : {}),
      },
      include: {
        _count: { select: { modules: true } },
      },
      orderBy: { title: 'asc' },
    });

    const exams = introOnly
      ? []
      : await this.prisma.client.exam.findMany({
          where: {
            status: ContentPublishStatus.PUBLISHED,
            licenseCategory: ctx.licenseCategory,
            OR: [{ courseId: null }, { course: { deletedAt: null } }],
          },
          orderBy: { title: 'asc' },
        });

    const resourceProgress = await this.prisma.client.resourceProgress.findMany(
      {
        where: { traineeProfileId: ctx.traineeProfileId },
      },
    );
    const progressByResource = new Map(
      resourceProgress.map((row) => [row.resourceId, row]),
    );

    return {
      enrollment: {
        id: ctx.enrollmentId,
        status: ctx.status,
        licenseCategory: ctx.licenseCategory,
        licenseClass: ctx.licenseClass,
      },
      access: {
        introMaterials: true,
        officialTheory: canAccessOfficialTheory(ctx.status),
        mockExams: !introOnly,
      },
      resources: visibleResources.map((resource) => ({
        ...resource,
        assigned: true,
        progress: progressByResource.get(resource.id) ?? null,
      })),
      courses: courses.map((course) => ({
        ...course,
        assigned: true,
      })),
      exams,
    };
  }

  async listTeacherStudents(teacherUserId: string) {
    const enrollments = await this.prisma.client.enrollment.findMany({
      where: {
        deletedAt: null,
        status: {
          in: [
            'WAITING_FOR_CLASS',
            'ENROLLED',
            'IN_TRAINING',
            'TRAINING_COMPLETED',
          ],
        },
      },
      include: {
        traineeProfile: {
          include: {
            user: {
              select: {
                id: true,
                firstName: true,
                lastName: true,
                email: true,
              },
            },
          },
        },
        classMembership: {
          include: {
            trainingClass: { select: { id: true, referenceId: true } },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    const profileIds = enrollments.map((row) => row.traineeProfileId);
    const [lessonProgress, resourceProgress] = await Promise.all([
      this.prisma.client.lessonProgress.groupBy({
        by: ['traineeProfileId'],
        where: {
          traineeProfileId: { in: profileIds },
          completedAt: { not: null },
        },
        _count: { _all: true },
      }),
      this.prisma.client.resourceProgress.groupBy({
        by: ['traineeProfileId'],
        where: {
          traineeProfileId: { in: profileIds },
          completedAt: { not: null },
        },
        _count: { _all: true },
      }),
    ]);
    const lessons = new Map(
      lessonProgress.map((row) => [row.traineeProfileId, row._count._all]),
    );
    const resources = new Map(
      resourceProgress.map((row) => [row.traineeProfileId, row._count._all]),
    );

    return enrollments.map((enrollment) => ({
      enrollmentId: enrollment.id,
      referenceId: enrollment.referenceId,
      status: enrollment.status,
      licenseCategory: enrollment.licenseCategory,
      student: enrollment.traineeProfile.user,
      classes: enrollment.classMembership
        ? [enrollment.classMembership.trainingClass]
        : [],
      completedLessons: lessons.get(enrollment.traineeProfileId) ?? 0,
      completedResources: resources.get(enrollment.traineeProfileId) ?? 0,
      teacherUserId,
    }));
  }
}
