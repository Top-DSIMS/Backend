import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  Prisma,
  QuestionDifficulty,
} from '../../../../prisma/generated/client';
import { PrismaService } from '../../../prisma/prisma.service';
import { generateReferenceId } from '../../../utils/reference-id';
import { licenseClassForCategory } from '../../enrollment/shared/enrollment.constants';
import { QUESTION_REFERENCE_PREFIX } from '../shared/learning.constants';
import {
  CreateQuestionDto,
  type QuestionOptionDto,
} from './dto/create-question.dto';
import { ListQuestionsQueryDto } from './dto/list-questions-query.dto';
import { UpdateQuestionDto } from './dto/update-question.dto';

/** Safe projection returned to trainees — omits isCorrect and explanation. */
const traineeQuestionSelect = {
  id: true,
  referenceId: true,
  courseId: true,
  moduleId: true,
  lessonId: true,
  topic: true,
  difficulty: true,
  licenseClass: true,
  licenseCategory: true,
  language: true,
  prompt: true,
  imageUrl: true,
  isActive: true,
  createdById: true,
  createdAt: true,
  updatedAt: true,
  options: {
    orderBy: { sortOrder: 'asc' as const },
    select: {
      id: true,
      optionKey: true,
      text: true,
      sortOrder: true,
    },
  },
} satisfies Prisma.QuestionSelect;

/** Full projection for staff/admins managing the question bank. */
const staffQuestionSelect = {
  ...traineeQuestionSelect,
  explanation: true,
  options: {
    orderBy: { sortOrder: 'asc' as const },
    select: {
      id: true,
      optionKey: true,
      text: true,
      isCorrect: true,
      sortOrder: true,
    },
  },
} satisfies Prisma.QuestionSelect;

@Injectable()
export class QuestionService {
  constructor(private readonly prisma: PrismaService) {}

  async create(dto: CreateQuestionDto, createdById?: string) {
    const normalizedOptions = normalizeAndValidateOptions(dto.options);
    await this.validateHierarchyLinks({
      courseId: dto.courseId,
      moduleId: dto.moduleId,
      lessonId: dto.lessonId,
    });

    const referenceId = await generateReferenceId(
      this.prisma.client,
      'question',
      QUESTION_REFERENCE_PREFIX,
    );
    const licenseCategory = dto.licenseCategory ?? null;
    const licenseClass =
      dto.licenseClass ??
      (licenseCategory ? licenseClassForCategory(licenseCategory) : null);

    return this.prisma.client.question.create({
      data: {
        referenceId,
        courseId: dto.courseId ?? null,
        moduleId: dto.moduleId ?? null,
        lessonId: dto.lessonId ?? null,
        topic: dto.topic.trim(),
        difficulty: dto.difficulty ?? QuestionDifficulty.MEDIUM,
        licenseClass,
        licenseCategory,
        language: dto.language ?? 'en',
        prompt: dto.prompt.trim(),
        explanation: dto.explanation?.trim() ?? null,
        imageUrl: dto.imageUrl ?? null,
        isActive: dto.isActive ?? true,
        createdById,
        options: {
          create: normalizedOptions,
        },
      },
      select: staffQuestionSelect,
    });
  }

  async list(query: ListQuestionsQueryDto, includeAnswerKey: boolean) {
    const limit = Math.min(query.limit ?? 20, 100);
    const offset = query.offset ?? 0;

    const where: Prisma.QuestionWhereInput = {
      // Trainees can never query inactive questions even if they pass isActive=false.
      isActive: includeAnswerKey ? query.isActive : true,
      ...(query.topic
        ? { topic: { equals: query.topic.trim(), mode: 'insensitive' } }
        : {}),
      ...(query.difficulty ? { difficulty: query.difficulty } : {}),
      ...(query.licenseClass ? { licenseClass: query.licenseClass } : {}),
      ...(query.language ? { language: query.language } : {}),
      ...(query.courseId ? { courseId: query.courseId } : {}),
      ...(query.moduleId ? { moduleId: query.moduleId } : {}),
      ...(query.lessonId ? { lessonId: query.lessonId } : {}),
      ...(query.search
        ? {
            OR: [
              { prompt: { contains: query.search, mode: 'insensitive' } },
              { topic: { contains: query.search, mode: 'insensitive' } },
            ],
          }
        : {}),
    };

    const select = includeAnswerKey
      ? staffQuestionSelect
      : traineeQuestionSelect;

    const [data, total] = await this.prisma.client.$transaction([
      this.prisma.client.question.findMany({
        where,
        select,
        orderBy: { createdAt: 'desc' },
        take: limit,
        skip: offset,
      }),
      this.prisma.client.question.count({ where }),
    ]);

    return { data, total, limit, offset };
  }

  async getById(id: string, includeAnswerKey: boolean) {
    const question = await this.prisma.client.question.findFirst({
      where: {
        id,
        ...(includeAnswerKey ? {} : { isActive: true }),
      },
      select: includeAnswerKey ? staffQuestionSelect : traineeQuestionSelect,
    });

    if (!question) throw new NotFoundException('Question not found');
    return question;
  }

  async update(id: string, dto: UpdateQuestionDto) {
    const existing = await this.prisma.client.question.findUnique({
      where: { id },
      select: {
        id: true,
        courseId: true,
        moduleId: true,
        lessonId: true,
      },
    });
    if (!existing) throw new NotFoundException('Question not found');

    const nextCourseId =
      dto.courseId !== undefined ? dto.courseId : existing.courseId;
    const nextModuleId =
      dto.moduleId !== undefined ? dto.moduleId : existing.moduleId;
    const nextLessonId =
      dto.lessonId !== undefined ? dto.lessonId : existing.lessonId;

    if (
      dto.courseId !== undefined ||
      dto.moduleId !== undefined ||
      dto.lessonId !== undefined
    ) {
      await this.validateHierarchyLinks({
        courseId: nextCourseId,
        moduleId: nextModuleId,
        lessonId: nextLessonId,
      });
    }

    const normalizedOptions =
      dto.options !== undefined
        ? normalizeAndValidateOptions(dto.options)
        : undefined;

    return this.prisma.client.$transaction(async (tx) => {
      if (normalizedOptions) {
        const answerCount = await tx.examAttemptAnswer.count({
          where: { questionId: id },
        });
        if (answerCount > 0) {
          throw new ConflictException(
            'Cannot replace options on a question that already has submitted exam answers. Deactivate it and create a new question instead.',
          );
        }
        await tx.questionOption.deleteMany({ where: { questionId: id } });
      }

      return tx.question.update({
        where: { id },
        data: {
          topic: dto.topic !== undefined ? dto.topic.trim() : undefined,
          difficulty: dto.difficulty,
          licenseClass: dto.licenseClass,
          licenseCategory: dto.licenseCategory,
          language: dto.language,
          prompt: dto.prompt !== undefined ? dto.prompt.trim() : undefined,
          explanation:
            dto.explanation === undefined
              ? undefined
              : dto.explanation === null
                ? null
                : dto.explanation.trim(),
          imageUrl: dto.imageUrl,
          courseId: dto.courseId,
          moduleId: dto.moduleId,
          lessonId: dto.lessonId,
          isActive: dto.isActive,
          ...(normalizedOptions
            ? { options: { create: normalizedOptions } }
            : {}),
        },
        select: staffQuestionSelect,
      });
    });
  }

  /** Soft-deactivates a question so past exam attempts retain referential integrity. */
  async deactivate(id: string) {
    const existing = await this.prisma.client.question.findUnique({
      where: { id },
      select: { id: true },
    });
    if (!existing) throw new NotFoundException('Question not found');

    return this.prisma.client.question.update({
      where: { id },
      data: { isActive: false },
      select: staffQuestionSelect,
    });
  }

  private async validateHierarchyLinks(links: {
    courseId?: string | null;
    moduleId?: string | null;
    lessonId?: string | null;
  }) {
    if (links.courseId) {
      const course = await this.prisma.client.course.findFirst({
        where: { id: links.courseId, deletedAt: null },
        select: { id: true },
      });
      if (!course) throw new NotFoundException('Course not found');
    }

    if (links.moduleId) {
      const mod = await this.prisma.client.module.findUnique({
        where: { id: links.moduleId },
        include: { course: { select: { id: true, deletedAt: true } } },
      });
      if (!mod || mod.course.deletedAt) {
        throw new NotFoundException('Module not found');
      }
      if (links.courseId && mod.courseId !== links.courseId) {
        throw new BadRequestException(
          'moduleId does not belong to the specified courseId',
        );
      }
    }

    if (links.lessonId) {
      const lesson = await this.prisma.client.lesson.findUnique({
        where: { id: links.lessonId },
        include: {
          module: {
            select: {
              id: true,
              courseId: true,
              course: { select: { deletedAt: true } },
            },
          },
        },
      });
      if (!lesson || lesson.module.course.deletedAt) {
        throw new NotFoundException('Lesson not found');
      }
      if (links.moduleId && lesson.moduleId !== links.moduleId) {
        throw new BadRequestException(
          'lessonId does not belong to the specified moduleId',
        );
      }
      if (links.courseId && lesson.module.courseId !== links.courseId) {
        throw new BadRequestException(
          'lessonId does not belong to the specified courseId',
        );
      }
    }
  }
}

export function normalizeAndValidateOptions(options: QuestionOptionDto[]) {
  if (!Array.isArray(options) || options.length < 2) {
    throw new BadRequestException('A question must have at least 2 options');
  }

  const seenKeys = new Set<string>();
  let correctCount = 0;

  const normalized = options.map((opt, idx) => {
    const optionKey = opt.optionKey.trim().toUpperCase();
    if (!optionKey) {
      throw new BadRequestException('Option key must not be empty');
    }
    if (seenKeys.has(optionKey)) {
      throw new BadRequestException(`Duplicate option key "${optionKey}"`);
    }
    seenKeys.add(optionKey);

    const text = opt.text.trim();
    if (!text) {
      throw new BadRequestException(
        `Option "${optionKey}" text must not be empty`,
      );
    }

    if (opt.isCorrect) correctCount++;

    return {
      optionKey,
      text,
      isCorrect: opt.isCorrect,
      sortOrder: opt.sortOrder ?? idx,
    };
  });

  if (correctCount !== 1) {
    throw new BadRequestException(
      'A multiple-choice question must have exactly one correct option',
    );
  }

  return normalized;
}
