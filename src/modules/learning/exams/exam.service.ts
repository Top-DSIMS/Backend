import { Injectable, NotFoundException } from '@nestjs/common';
import {
  ContentPublishStatus,
  Prisma,
} from '../../../../prisma/generated/client';
import { PrismaService } from '../../../prisma/prisma.service';
import { generateReferenceId } from '../../../utils/reference-id';
import { licenseClassForCategory } from '../../enrollment/shared/enrollment.constants';
import { EXAM_REFERENCE_PREFIX } from '../shared/learning.constants';
import { LearningAccessService } from '../shared/learning-access.service';
import { CreateExamDto } from './dto/create-exam.dto';
import { ListExamsQueryDto } from './dto/list-exams-query.dto';
import { UpdateExamDto } from './dto/update-exam.dto';

const examInclude = {
  course: {
    select: {
      id: true,
      referenceId: true,
      title: true,
      licenseClass: true,
    },
  },
  _count: {
    select: { attempts: true },
  },
} satisfies Prisma.ExamInclude;

@Injectable()
export class ExamService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: LearningAccessService,
  ) {}

  async create(dto: CreateExamDto, createdById?: string) {
    if (dto.courseId) {
      await this.assertCourseExists(dto.courseId);
    }

    const referenceId = await generateReferenceId(
      this.prisma.client,
      'exam',
      EXAM_REFERENCE_PREFIX,
    );
    const licenseCategory = dto.licenseCategory ?? null;
    const licenseClass =
      dto.licenseClass ??
      (licenseCategory ? licenseClassForCategory(licenseCategory) : null);

    return this.prisma.client.exam.create({
      data: {
        referenceId,
        courseId: dto.courseId ?? null,
        title: dto.title.trim(),
        licenseClass,
        licenseCategory,
        language: dto.language ?? 'en',
        passThreshold: dto.passThreshold ?? 70,
        durationMin: dto.durationMin ?? null,
        questionCount: dto.questionCount ?? null,
        status: ContentPublishStatus.DRAFT,
        createdById,
      },
      include: examInclude,
    });
  }

  async list(
    query: ListExamsQueryDto,
    includeUnpublished: boolean,
    traineeUserId?: string,
  ) {
    const limit = Math.min(query.limit ?? 20, 100);
    const offset = query.offset ?? 0;

    let traineeFilter: Prisma.ExamWhereInput = {};
    if (!includeUnpublished && traineeUserId) {
      const ctx =
        await this.access.requireTraineeLearningContext(traineeUserId);
      this.access.assertMockExamAccess(ctx);
      traineeFilter = { licenseCategory: ctx.licenseCategory };
    }

    const where: Prisma.ExamWhereInput = {
      // Trainees never see drafts or archived exams, even if they pass status.
      status: includeUnpublished
        ? query.status
        : ContentPublishStatus.PUBLISHED,
      ...(query.courseId ? { courseId: query.courseId } : {}),
      ...(query.licenseCategory
        ? { licenseCategory: query.licenseCategory }
        : {}),
      ...(query.licenseClass ? { licenseClass: query.licenseClass } : {}),
      ...traineeFilter,
      ...(query.language ? { language: query.language } : {}),
      ...(query.search
        ? { title: { contains: query.search, mode: 'insensitive' } }
        : {}),
      ...(includeUnpublished
        ? {}
        : {
            OR: [{ courseId: null }, { course: { deletedAt: null } }],
          }),
    };

    const [data, total] = await this.prisma.client.$transaction([
      this.prisma.client.exam.findMany({
        where,
        include: examInclude,
        orderBy: { createdAt: 'desc' },
        take: limit,
        skip: offset,
      }),
      this.prisma.client.exam.count({ where }),
    ]);

    return { data, total, limit, offset };
  }

  async getById(
    id: string,
    includeUnpublished: boolean,
    traineeUserId?: string,
  ) {
    const exam = await this.prisma.client.exam.findFirst({
      where: {
        id,
        ...(includeUnpublished
          ? {}
          : {
              status: ContentPublishStatus.PUBLISHED,
              OR: [{ courseId: null }, { course: { deletedAt: null } }],
            }),
      },
      include: examInclude,
    });

    if (!exam) throw new NotFoundException('Exam not found');

    if (!includeUnpublished && traineeUserId) {
      const ctx =
        await this.access.requireTraineeLearningContext(traineeUserId);
      this.access.assertMockExamAccess(ctx);
      this.access.assertCategoryMatch(
        ctx,
        exam.licenseCategory,
        exam.licenseClass,
      );
    }

    return exam;
  }

  async update(id: string, dto: UpdateExamDto) {
    await this.assertExamExists(id);
    if (dto.courseId) {
      await this.assertCourseExists(dto.courseId);
    }
    const licenseCategory = dto.licenseCategory;
    const licenseClass =
      dto.licenseClass !== undefined
        ? dto.licenseClass
        : licenseCategory
          ? licenseClassForCategory(licenseCategory)
          : undefined;

    return this.prisma.client.exam.update({
      where: { id },
      data: {
        title: dto.title !== undefined ? dto.title.trim() : undefined,
        courseId: dto.courseId,
        licenseCategory,
        licenseClass,
        language: dto.language,
        passThreshold: dto.passThreshold,
        durationMin: dto.durationMin,
        questionCount: dto.questionCount,
      },
      include: examInclude,
    });
  }

  async publish(id: string) {
    await this.assertExamExists(id);
    return this.prisma.client.exam.update({
      where: { id },
      data: { status: ContentPublishStatus.PUBLISHED },
      include: examInclude,
    });
  }

  async unpublish(id: string) {
    await this.assertExamExists(id);
    return this.prisma.client.exam.update({
      where: { id },
      data: { status: ContentPublishStatus.DRAFT },
      include: examInclude,
    });
  }

  private async assertExamExists(id: string) {
    const exam = await this.prisma.client.exam.findUnique({
      where: { id },
      select: { id: true },
    });
    if (!exam) throw new NotFoundException('Exam not found');
    return exam;
  }

  private async assertCourseExists(courseId: string) {
    const course = await this.prisma.client.course.findFirst({
      where: { id: courseId, deletedAt: null },
      select: { id: true },
    });
    if (!course) throw new NotFoundException('Course not found');
    return course;
  }
}
