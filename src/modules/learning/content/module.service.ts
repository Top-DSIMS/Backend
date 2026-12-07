import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ContentPublishStatus } from '../../../../prisma/generated/client';
import { PrismaService } from '../../../prisma/prisma.service';
import { generateReferenceId } from '../../../utils/reference-id';
import { MODULE_REFERENCE_PREFIX } from '../shared/learning.constants';
import { CreateModuleDto } from './dto/create-module.dto';
import { UpdateModuleDto } from './dto/update-module.dto';

@Injectable()
export class ModuleService {
  constructor(private readonly prisma: PrismaService) {}

  async create(courseId: string, dto: CreateModuleDto) {
    const course = await this.findCourse(courseId);

    const sortOrder = dto.sortOrder ?? (await this.nextSortOrder(courseId));
    const referenceId = await generateReferenceId(
      this.prisma.client,
      'module',
      MODULE_REFERENCE_PREFIX,
    );

    return this.prisma.client.module.create({
      data: {
        referenceId,
        courseId: course.id,
        title: dto.title,
        sortOrder,
        status: dto.status ?? ContentPublishStatus.DRAFT,
      },
    });
  }

  async list(courseId: string, includeUnpublished: boolean) {
    const course = await this.findCourse(courseId);
    if (
      !includeUnpublished &&
      course.status !== ContentPublishStatus.PUBLISHED
    ) {
      throw new NotFoundException('Course not found');
    }

    return this.prisma.client.module.findMany({
      where: {
        courseId: course.id,
        ...(includeUnpublished
          ? {}
          : { status: ContentPublishStatus.PUBLISHED }),
      },
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
    });
  }

  async update(id: string, dto: UpdateModuleDto) {
    const existing = await this.prisma.client.module.findUnique({
      where: { id },
      include: { course: { select: { deletedAt: true } } },
    });
    if (!existing || existing.course.deletedAt) {
      throw new NotFoundException('Module not found');
    }

    return this.prisma.client.module.update({
      where: { id },
      data: {
        title: dto.title,
        sortOrder: dto.sortOrder,
        status: dto.status,
      },
    });
  }

  private async findCourse(courseId: string) {
    const course = await this.prisma.client.course.findFirst({
      where: { id: courseId, deletedAt: null },
      select: { id: true, status: true },
    });
    if (!course) throw new NotFoundException('Course not found');
    return course;
  }

  private async nextSortOrder(courseId: string): Promise<number> {
    const aggregate = await this.prisma.client.module.aggregate({
      where: { courseId },
      _max: { sortOrder: true },
    });
    const max = aggregate._max.sortOrder;
    return max === null ? 0 : max + 1;
  }

  /** Shared guard used by lesson creation to ensure the course is not deleted. */
  async assertModuleExists(moduleId: string) {
    const module = await this.prisma.client.module.findUnique({
      where: { id: moduleId },
      include: { course: { select: { id: true, deletedAt: true } } },
    });
    if (!module || module.course.deletedAt) {
      throw new NotFoundException('Module not found');
    }
    return module;
  }

  /** Used when a caller supplies an explicit out-of-range ordering value. */
  static assertNonNegativeSortOrder(value: number | undefined) {
    if (value !== undefined && value < 0) {
      throw new BadRequestException('sortOrder must be zero or greater');
    }
  }
}
