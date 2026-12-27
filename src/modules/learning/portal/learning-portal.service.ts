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
      resources: visibleResources,
      courses,
      exams,
    };
  }
}
