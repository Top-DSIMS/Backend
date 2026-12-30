import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ContentPublishStatus } from '../../../../prisma/generated/client';
import { PrismaService } from '../../../prisma/prisma.service';
import { generateReferenceId } from '../../../utils/reference-id';
import { LESSON_REFERENCE_PREFIX } from '../shared/learning.constants';
import { LearningAccessService } from '../shared/learning-access.service';
import { CreateLessonDto } from './dto/create-lesson.dto';
import { UpdateLessonDto } from './dto/update-lesson.dto';

@Injectable()
export class LessonService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: LearningAccessService,
  ) {}

  async create(moduleId: string, dto: CreateLessonDto, createdById?: string) {
    const parent = await this.loadModule(moduleId);

    const sortOrder = dto.sortOrder ?? (await this.nextSortOrder(moduleId));
    const referenceId = await generateReferenceId(
      this.prisma.client,
      'lesson',
      LESSON_REFERENCE_PREFIX,
    );

    return this.prisma.client.lesson.create({
      data: {
        referenceId,
        moduleId: parent.id,
        title: dto.title,
        contentType: dto.contentType ?? 'text',
        body: dto.body,
        contentUrl: dto.contentUrl,
        language: dto.language ?? parent.course.language ?? 'en',
        durationMin: dto.durationMin,
        sortOrder,
        status: dto.status ?? parent.status,
        downloadable: dto.downloadable ?? true,
        offlineFileUrl: dto.offlineFileUrl,
        createdById,
      },
    });
  }

  async list(moduleId: string, includeUnpublished: boolean) {
    const parent = await this.loadModule(moduleId);

    if (
      !includeUnpublished &&
      (parent.course.deletedAt ||
        parent.course.status !== ContentPublishStatus.PUBLISHED ||
        parent.status !== ContentPublishStatus.PUBLISHED)
    ) {
      throw new NotFoundException('Module not found');
    }

    return this.prisma.client.lesson.findMany({
      where: {
        moduleId: parent.id,
        ...(includeUnpublished
          ? {}
          : { status: ContentPublishStatus.PUBLISHED }),
      },
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
    });
  }

  async getById(id: string, includeUnpublished: boolean, userId?: string) {
    const lesson = await this.prisma.client.lesson.findFirst({
      where: {
        id,
        ...(includeUnpublished
          ? {}
          : { status: ContentPublishStatus.PUBLISHED }),
      },
      include: {
        module: {
          select: {
            id: true,
            title: true,
            courseId: true,
            status: true,
            course: {
              select: {
                id: true,
                title: true,
                status: true,
                deletedAt: true,
                materialKind: true,
                licenseCategory: true,
                licenseClass: true,
              },
            },
          },
        },
      },
    });

    if (
      !lesson ||
      lesson.module.course.deletedAt ||
      (!includeUnpublished &&
        (lesson.module.status !== ContentPublishStatus.PUBLISHED ||
          lesson.module.course.status !== ContentPublishStatus.PUBLISHED))
    ) {
      throw new NotFoundException('Lesson not found');
    }

    if (!includeUnpublished && userId) {
      const trainee = await this.prisma.client.traineeProfile.findUnique({
        where: { userId },
        select: { id: true },
      });
      if (trainee) {
        const ctx = await this.access.requireTraineeLearningContext(userId);
        this.access.assertMaterialKindAccess(
          ctx,
          lesson.module.course.materialKind,
        );
        this.access.assertCategoryMatch(
          ctx,
          lesson.module.course.licenseCategory,
          lesson.module.course.licenseClass,
        );
      }
    }

    return lesson;
  }

  async update(id: string, dto: UpdateLessonDto) {
    const existing = await this.prisma.client.lesson.findUnique({
      where: { id },
      include: {
        module: { include: { course: { select: { deletedAt: true } } } },
      },
    });
    if (!existing || existing.module.course.deletedAt) {
      throw new NotFoundException('Lesson not found');
    }

    return this.prisma.client.lesson.update({
      where: { id },
      data: {
        title: dto.title,
        contentType: dto.contentType,
        body: dto.body,
        contentUrl: dto.contentUrl,
        language: dto.language,
        durationMin: dto.durationMin,
        sortOrder: dto.sortOrder,
        status: dto.status,
        downloadable: dto.downloadable,
        offlineFileUrl: dto.offlineFileUrl,
      },
    });
  }

  async getDownload(id: string, userId: string, canManage: boolean) {
    const lesson = await this.getById(id, canManage, userId);
    if (!canManage) {
      const trainee = await this.prisma.client.traineeProfile.findUnique({
        where: { userId },
        select: { id: true },
      });
      if (trainee) {
        const ctx = await this.access.requireTraineeLearningContext(userId);
        this.access.assertMaterialKindAccess(
          ctx,
          lesson.module.course.materialKind,
        );
        this.access.assertCategoryMatch(
          ctx,
          lesson.module.course.licenseCategory,
          lesson.module.course.licenseClass,
        );
      }
    }
    const url = lesson.offlineFileUrl || lesson.contentUrl;
    if (!lesson.downloadable || !url) {
      throw new ForbiddenException('No downloadable file for this lesson');
    }
    return {
      lessonId: lesson.id,
      title: lesson.title,
      downloadUrl: url,
      contentType: lesson.contentType,
    };
  }

  private async loadModule(moduleId: string) {
    const parent = await this.prisma.client.module.findUnique({
      where: { id: moduleId },
      include: {
        course: {
          select: {
            id: true,
            status: true,
            language: true,
            deletedAt: true,
          },
        },
      },
    });
    if (!parent || parent.course.deletedAt) {
      throw new NotFoundException('Module not found');
    }
    return parent;
  }

  private async nextSortOrder(moduleId: string): Promise<number> {
    const aggregate = await this.prisma.client.lesson.aggregate({
      where: { moduleId },
      _max: { sortOrder: true },
    });
    const max = aggregate._max.sortOrder;
    return max === null ? 0 : max + 1;
  }
}
