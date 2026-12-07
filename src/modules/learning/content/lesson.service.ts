import { Injectable, NotFoundException } from '@nestjs/common';
import { ContentPublishStatus } from '../../../../prisma/generated/client';
import { PrismaService } from '../../../prisma/prisma.service';
import { generateReferenceId } from '../../../utils/reference-id';
import { LESSON_REFERENCE_PREFIX } from '../shared/learning.constants';
import { CreateLessonDto } from './dto/create-lesson.dto';
import { UpdateLessonDto } from './dto/update-lesson.dto';

@Injectable()
export class LessonService {
  constructor(private readonly prisma: PrismaService) {}

  async create(moduleId: string, dto: CreateLessonDto) {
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

  async getById(id: string, includeUnpublished: boolean) {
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
              select: { id: true, title: true, status: true, deletedAt: true },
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
      },
    });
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
