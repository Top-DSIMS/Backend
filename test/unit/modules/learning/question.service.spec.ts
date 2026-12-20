import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import {
  LicenseClass,
  QuestionDifficulty,
} from '../../../../prisma/generated/client';
import {
  normalizeAndValidateOptions,
  QuestionService,
} from '../../../../src/modules/learning/questions/question.service';
import { PrismaService } from '../../../../src/prisma/prisma.service';

jest.mock('../../../../src/utils/reference-id', () => ({
  generateReferenceId: jest.fn().mockResolvedValue('SYN-QST-00001'),
}));

function makePrisma() {
  const question = {
    create: jest.fn(),
    findMany: jest.fn(),
    findFirst: jest.fn(),
    findUnique: jest.fn(),
    count: jest.fn(),
    update: jest.fn(),
  };
  const questionOption = {
    deleteMany: jest.fn(),
  };
  const examAttemptAnswer = {
    count: jest.fn(),
  };
  const course = { findFirst: jest.fn() };
  const mod = { findUnique: jest.fn() };
  const lesson = { findUnique: jest.fn() };

  const client: Record<string, unknown> = {
    question,
    questionOption,
    examAttemptAnswer,
    course,
    module: mod,
    lesson,
    $transaction: jest.fn(
      (
        arg: Promise<unknown>[] | ((tx: unknown) => Promise<unknown>),
      ): Promise<unknown> =>
        typeof arg === 'function' ? arg(client) : Promise.all(arg),
    ),
  };

  return {
    prisma: { client } as unknown as PrismaService,
    question,
    questionOption,
    examAttemptAnswer,
    course,
    mod,
    lesson,
  };
}

const sampleOptions = [
  { optionKey: 'a', text: 'Stop completely', isCorrect: true },
  { optionKey: 'b', text: 'Speed up', isCorrect: false },
];

describe('QuestionService', () => {
  it('validates and normalizes options with exactly one correct answer', () => {
    const result = normalizeAndValidateOptions(sampleOptions);
    expect(result).toEqual([
      {
        optionKey: 'A',
        text: 'Stop completely',
        isCorrect: true,
        sortOrder: 0,
      },
      { optionKey: 'B', text: 'Speed up', isCorrect: false, sortOrder: 1 },
    ]);
  });

  it('rejects duplicate option keys (case-insensitive)', () => {
    expect(() =>
      normalizeAndValidateOptions([
        { optionKey: 'a', text: 'One', isCorrect: true },
        { optionKey: 'A', text: 'Two', isCorrect: false },
      ]),
    ).toThrow(BadRequestException);
  });

  it('rejects zero or multiple correct options', () => {
    expect(() =>
      normalizeAndValidateOptions([
        { optionKey: 'A', text: 'One', isCorrect: false },
        { optionKey: 'B', text: 'Two', isCorrect: false },
      ]),
    ).toThrow(BadRequestException);

    expect(() =>
      normalizeAndValidateOptions([
        { optionKey: 'A', text: 'One', isCorrect: true },
        { optionKey: 'B', text: 'Two', isCorrect: true },
      ]),
    ).toThrow(BadRequestException);
  });

  it('creates a question linked to a course/module/lesson with reference id', async () => {
    const { prisma, question, course, mod, lesson } = makePrisma();
    course.findFirst.mockResolvedValue({ id: 'c1' });
    mod.findUnique.mockResolvedValue({
      id: 'm1',
      courseId: 'c1',
      course: { id: 'c1', deletedAt: null },
    });
    lesson.findUnique.mockResolvedValue({
      id: 'l1',
      moduleId: 'm1',
      module: { id: 'm1', courseId: 'c1', course: { deletedAt: null } },
    });
    question.create.mockResolvedValue({ id: 'q1' });

    const service = new QuestionService(prisma);
    await service.create({
      topic: 'Road Signs',
      difficulty: QuestionDifficulty.EASY,
      licenseClass: LicenseClass.B,
      prompt: 'What does a STOP sign mean?',
      explanation: 'Always come to a full stop.',
      courseId: 'c1',
      moduleId: 'm1',
      lessonId: 'l1',
      options: sampleOptions,
    });

    expect(question.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          referenceId: 'SYN-QST-00001',
          courseId: 'c1',
          moduleId: 'm1',
          lessonId: 'l1',
          topic: 'Road Signs',
          options: {
            create: [
              {
                optionKey: 'A',
                text: 'Stop completely',
                isCorrect: true,
                sortOrder: 0,
              },
              {
                optionKey: 'B',
                text: 'Speed up',
                isCorrect: false,
                sortOrder: 1,
              },
            ],
          },
        }),
      }),
    );
  });

  it('rejects mismatched moduleId and courseId hierarchy', async () => {
    const { prisma, course, mod } = makePrisma();
    course.findFirst.mockResolvedValue({ id: 'c1' });
    mod.findUnique.mockResolvedValue({
      id: 'm1',
      courseId: 'other-course',
      course: { id: 'other-course', deletedAt: null },
    });

    const service = new QuestionService(prisma);
    await expect(
      service.create({
        topic: 'Signs',
        prompt: 'Question?',
        courseId: 'c1',
        moduleId: 'm1',
        options: sampleOptions,
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('forces active-only and strips isCorrect and explanation for trainees when listing', async () => {
    const { prisma, question } = makePrisma();
    question.findMany.mockResolvedValue([]);
    question.count.mockResolvedValue(0);

    const service = new QuestionService(prisma);
    await service.list({ isActive: false, limit: 10, offset: 0 }, false);

    const callArg = question.findMany.mock.calls[0][0];
    expect(callArg.where.isActive).toBe(true);
    expect(callArg.select.explanation).toBeUndefined();
    expect(callArg.select.options.select.isCorrect).toBeUndefined();
  });

  it('includes isCorrect and explanation for staff when getting by id', async () => {
    const { prisma, question } = makePrisma();
    question.findFirst.mockResolvedValue({ id: 'q1' });

    const service = new QuestionService(prisma);
    await service.getById('q1', true);

    const callArg = question.findFirst.mock.calls[0][0];
    expect(callArg.select.explanation).toBe(true);
    expect(callArg.select.options.select.isCorrect).toBe(true);
  });

  it('blocks replacing options on a question that already has submitted answers', async () => {
    const { prisma, question, examAttemptAnswer, questionOption } =
      makePrisma();
    question.findUnique.mockResolvedValue({
      id: 'q1',
      courseId: null,
      moduleId: null,
      lessonId: null,
    });
    examAttemptAnswer.count.mockResolvedValue(3);

    const service = new QuestionService(prisma);
    await expect(
      service.update('q1', { options: sampleOptions }),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(questionOption.deleteMany).not.toHaveBeenCalled();
  });

  it('throws NotFound when deactivating an unknown question', async () => {
    const { prisma, question } = makePrisma();
    question.findUnique.mockResolvedValue(null);

    const service = new QuestionService(prisma);
    await expect(service.deactivate('missing')).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });
});
