import { Injectable, NotFoundException } from '@nestjs/common';
import {
  ContentPublishStatus,
  EnrollmentStatus,
  LearningMaterialKind,
  Prisma,
} from '../../../../prisma/generated/client';
import { PrismaService } from '../../../prisma/prisma.service';
import { generateReferenceId } from '../../../utils/reference-id';
import { licenseClassForCategory } from '../../enrollment/shared/enrollment.constants';
import { COURSE_REFERENCE_PREFIX } from '../shared/learning.constants';
import { LearningAccessService } from '../shared/learning-access.service';
import { CreateCourseDto } from './dto/create-course.dto';
import { ListCoursesQueryDto } from './dto/list-courses-query.dto';
import { UpdateCourseDto } from './dto/update-course.dto';

const courseSummaryInclude = {
  _count: { select: { modules: true } },
} satisfies Prisma.CourseInclude;

function courseDetailInclude(publishedOnly: boolean) {
  return {
    modules: {
      where: publishedOnly
        ? { status: ContentPublishStatus.PUBLISHED }
        : undefined,
      orderBy: { sortOrder: 'asc' as const },
      include: {
        lessons: {
          where: publishedOnly
            ? { status: ContentPublishStatus.PUBLISHED }
            : undefined,
          orderBy: { sortOrder: 'asc' as const },
        },
      },
    },
  } satisfies Prisma.CourseInclude;
}

@Injectable()
export class CourseService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: LearningAccessService,
  ) {}

  async create(dto: CreateCourseDto, createdById?: string) {
    const referenceId = await generateReferenceId(
      this.prisma.client,
      'course',
      COURSE_REFERENCE_PREFIX,
    );
    const licenseClass =
      dto.licenseClass ?? licenseClassForCategory(dto.licenseCategory);

    return this.prisma.client.course.create({
      data: {
        referenceId,
        title: dto.title,
        licenseClass,
        licenseCategory: dto.licenseCategory,
        materialKind: dto.materialKind ?? LearningMaterialKind.OFFICIAL_THEORY,
        language: dto.language ?? 'en',
        description: dto.description,
        version: dto.version ?? 1,
        status: ContentPublishStatus.DRAFT,
        createdById,
      },
      include: courseSummaryInclude,
    });
  }

  async list(
    query: ListCoursesQueryDto,
    includeUnpublished: boolean,
    traineeUserId?: string,
  ) {
    const limit = Math.min(query.limit ?? 20, 100);
    const offset = query.offset ?? 0;

    let traineeFilter: Prisma.CourseWhereInput = {};
    if (!includeUnpublished && traineeUserId) {
      const ctx =
        await this.access.requireTraineeLearningContext(traineeUserId);
      traineeFilter = {
        licenseCategory: ctx.licenseCategory,
        ...(ctx.status === EnrollmentStatus.REGISTERED ||
        ctx.status === EnrollmentStatus.WAITING_FOR_CLASS
          ? {
              materialKind: {
                in: [
                  LearningMaterialKind.INTRO_CARD,
                  LearningMaterialKind.THEORY_TIP,
                ],
              },
            }
          : {}),
      };
    }

    const where: Prisma.CourseWhereInput = {
      deletedAt: null,
      // Trainees never see drafts, even if they pass a status filter.
      status: includeUnpublished
        ? query.status
        : ContentPublishStatus.PUBLISHED,
      ...(query.licenseCategory
        ? { licenseCategory: query.licenseCategory }
        : {}),
      ...(query.licenseClass ? { licenseClass: query.licenseClass } : {}),
      ...(query.materialKind ? { materialKind: query.materialKind } : {}),
      ...(query.language ? { language: query.language } : {}),
      ...traineeFilter,
      ...(query.search
        ? {
            OR: [
              { title: { contains: query.search, mode: 'insensitive' } },
              { description: { contains: query.search, mode: 'insensitive' } },
            ],
          }
        : {}),
    };

    const [data, total] = await this.prisma.client.$transaction([
      this.prisma.client.course.findMany({
        where,
        include: courseSummaryInclude,
        orderBy: { createdAt: 'desc' },
        take: limit,
        skip: offset,
      }),
      this.prisma.client.course.count({ where }),
    ]);

    return { data, total, limit, offset };
  }

  async getById(
    id: string,
    includeUnpublished: boolean,
    traineeUserId?: string,
  ) {
    const course = await this.prisma.client.course.findFirst({
      where: {
        id,
        deletedAt: null,
        ...(includeUnpublished
          ? {}
          : { status: ContentPublishStatus.PUBLISHED }),
      },
      include: courseDetailInclude(!includeUnpublished),
    });

    if (!course) throw new NotFoundException('Course not found');

    if (!includeUnpublished && traineeUserId) {
      const ctx =
        await this.access.requireTraineeLearningContext(traineeUserId);
      this.access.assertMaterialKindAccess(ctx, course.materialKind);
      this.access.assertCategoryMatch(
        ctx,
        course.licenseCategory,
        course.licenseClass,
      );
    }

    return course;
  }

  async update(id: string, dto: UpdateCourseDto) {
    await this.assertCourseExists(id);
    const licenseCategory = dto.licenseCategory;
    const licenseClass =
      dto.licenseClass ??
      (licenseCategory ? licenseClassForCategory(licenseCategory) : undefined);

    return this.prisma.client.course.update({
      where: { id },
      data: {
        title: dto.title,
        licenseClass,
        licenseCategory,
        materialKind: dto.materialKind,
        language: dto.language,
        description: dto.description,
        version: dto.version,
      },
      include: courseSummaryInclude,
    });
  }

  async publish(id: string) {
    await this.assertCourseExists(id);
    return this.prisma.client.course.update({
      where: { id },
      data: { status: ContentPublishStatus.PUBLISHED },
      include: courseSummaryInclude,
    });
  }

  async unpublish(id: string) {
    await this.assertCourseExists(id);
    return this.prisma.client.course.update({
      where: { id },
      data: { status: ContentPublishStatus.DRAFT },
      include: courseSummaryInclude,
    });
  }

  async assertCourseExists(id: string) {
    const course = await this.prisma.client.course.findFirst({
      where: { id, deletedAt: null },
      select: { id: true },
    });
    if (!course) throw new NotFoundException('Course not found');
    return course;
  }
}
