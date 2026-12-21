import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { ExamAttemptStatus, Prisma } from '../../../../prisma/generated/client';
import { ExamAttemptService } from '../../../../src/modules/learning/exams/exam-attempt.service';
import { LearningAccessService } from '../../../../src/modules/learning/shared/learning-access.service';
import { PrismaService } from '../../../../src/prisma/prisma.service';

jest.mock('../../../../src/utils/reference-id', () => ({
  generateReferenceId: jest.fn().mockResolvedValue('SYN-EXA-00001'),
}));

function makeAccess(overrides?: { reject?: Error; status?: string }) {
  if (overrides?.reject) {
    return {
      requireTraineeLearningContext: jest
        .fn()
        .mockRejectedValue(overrides.reject),
      assertMockExamAccess: jest.fn(),
      assertCategoryMatch: jest.fn(),
    } as unknown as LearningAccessService;
  }
  return {
    requireTraineeLearningContext: jest.fn().mockResolvedValue({
      traineeProfileId: 'tp-1',
      userId: 'u1',
      status: overrides?.status ?? 'ENROLLED',
      licenseCategory: 'AUTO',
      licenseClass: 'B',
      enrollmentId: 'enr-1',
    }),
    assertMockExamAccess: jest.fn(),
    assertCategoryMatch: jest.fn(),
  } as unknown as LearningAccessService;
}

function makeQuestion(
  id: string,
  topic: string,
  correctOptId: string,
  wrongOptId: string,
) {
  return {
    id,
    referenceId: `SYN-QST-${id}`,
    topic,
    difficulty: 'MEDIUM',
    prompt: `Prompt for ${id}`,
    imageUrl: null,
    explanation: `Secret explanation for ${id}`,
    options: [
      {
        id: correctOptId,
        optionKey: 'A',
        text: 'Right answer',
        isCorrect: true,
        sortOrder: 0,
      },
      {
        id: wrongOptId,
        optionKey: 'B',
        text: 'Wrong answer',
        isCorrect: false,
        sortOrder: 1,
      },
    ],
  };
}

function makeAttemptRecord(overrides: Record<string, unknown> = {}) {
  const q1 = makeQuestion('q1', 'Signs', 'q1-ok', 'q1-no');
  const q2 = makeQuestion('q2', 'Safety', 'q2-ok', 'q2-no');
  const q3 = makeQuestion('q3', 'Signs', 'q3-ok', 'q3-no');

  return {
    id: 'att-1',
    referenceId: 'SYN-EXA-00001',
    examId: 'exam-1',
    traineeProfileId: 'tp-1',
    traineeProfile: { id: 'tp-1', userId: 'user-1' },
    status: ExamAttemptStatus.IN_PROGRESS,
    totalQuestions: 3,
    correctCount: null,
    incorrectCount: null,
    unansweredCount: null,
    score: null,
    passThreshold: 66,
    passed: null,
    topicBreakdown: null,
    focusLossCount: 0,
    startedAt: new Date('2026-12-20T10:00:00Z'),
    submittedAt: null,
    scoredAt: null,
    exam: {
      id: 'exam-1',
      referenceId: 'SYN-EXM-00001',
      title: 'Mock Exam',
      courseId: 'c1',
      licenseClass: 'B',
      language: 'en',
      passThreshold: 66,
      durationMin: 30,
    },
    attemptQuestions: [
      {
        questionId: q1.id,
        sortOrder: 0,
        shuffledOptionIds: ['q1-no', 'q1-ok'],
        question: q1,
      },
      {
        questionId: q2.id,
        sortOrder: 1,
        shuffledOptionIds: ['q2-ok', 'q2-no'],
        question: q2,
      },
      {
        questionId: q3.id,
        sortOrder: 2,
        shuffledOptionIds: ['q3-ok', 'q3-no'],
        question: q3,
      },
    ],
    answers: [],
    ...overrides,
  };
}

function makePrisma() {
  const traineeProfile = { findUnique: jest.fn() };
  const exam = { findFirst: jest.fn() };
  const question = { findMany: jest.fn() };
  const examAttempt = {
    findFirst: jest.fn(),
    findUnique: jest.fn(),
    findMany: jest.fn(),
    count: jest.fn(),
    create: jest.fn(),
    updateMany: jest.fn(),
  };
  const examAttemptQuestion = { createMany: jest.fn() };
  const examAttemptAnswer = { createMany: jest.fn() };

  const client: Record<string, unknown> = {
    traineeProfile,
    exam,
    question,
    examAttempt,
    examAttemptQuestion,
    examAttemptAnswer,
    $transaction: jest.fn(
      (
        arg: Promise<unknown>[] | ((tx: unknown) => Promise<unknown>),
      ): Promise<unknown> =>
        typeof arg === 'function' ? arg(client) : Promise.all(arg),
    ),
  };

  return {
    prisma: { client } as unknown as PrismaService,
    traineeProfile,
    exam,
    question,
    examAttempt,
    examAttemptQuestion,
    examAttemptAnswer,
  };
}

describe('ExamAttemptService', () => {
  it('starts a mock exam attempt without exposing isCorrect or explanation', async () => {
    const {
      prisma,
      traineeProfile,
      exam,
      question,
      examAttempt,
      examAttemptQuestion,
    } = makePrisma();
    traineeProfile.findUnique.mockResolvedValue({ id: 'tp-1', userId: 'u1' });
    exam.findFirst.mockResolvedValue({
      id: 'exam-1',
      referenceId: 'SYN-EXM-00001',
      title: 'Theory Mock',
      courseId: 'c1',
      licenseClass: 'B',
      language: 'en',
      passThreshold: 70,
      durationMin: 20,
      questionCount: 2,
    });
    examAttempt.findFirst.mockResolvedValue(null);
    question.findMany.mockResolvedValue([
      makeQuestion('q1', 'Signs', 'q1-ok', 'q1-no'),
      makeQuestion('q2', 'Safety', 'q2-ok', 'q2-no'),
    ]);
    examAttempt.create.mockResolvedValue({
      id: 'att-1',
      referenceId: 'SYN-EXA-00001',
      startedAt: new Date(),
    });
    examAttemptQuestion.createMany.mockResolvedValue({ count: 2 });

    const service = new ExamAttemptService(prisma, makeAccess());
    const result = await service.startAttempt('u1', 'exam-1');

    expect(result.status).toBe(ExamAttemptStatus.IN_PROGRESS);
    expect(result.totalQuestions).toBe(2);
    expect(result.questions).toHaveLength(2);
    for (const q of result.questions) {
      expect(q).not.toHaveProperty('explanation');
      for (const opt of q.options) {
        expect(opt).not.toHaveProperty('isCorrect');
      }
    }
    expect(examAttemptQuestion.createMany).toHaveBeenCalledTimes(1);
  });

  it('rejects starting an attempt when the trainee has no profile', async () => {
    const { prisma } = makePrisma();
    const service = new ExamAttemptService(
      prisma,
      makeAccess({
        reject: new NotFoundException('Trainee profile not found'),
      }),
    );
    await expect(service.startAttempt('u1', 'exam-1')).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('rejects starting a mock exam while waiting for class', async () => {
    const { prisma } = makePrisma();
    const access = makeAccess({ status: 'WAITING_FOR_CLASS' });
    (access.assertMockExamAccess as jest.Mock).mockImplementation(() => {
      throw new ForbiddenException(
        'Mock exams require an enrolled class status',
      );
    });
    const service = new ExamAttemptService(prisma, access);
    await expect(service.startAttempt('u1', 'exam-1')).rejects.toBeInstanceOf(
      ForbiddenException,
    );
  });

  it('rejects starting a second active attempt for the same exam', async () => {
    const { prisma, traineeProfile, exam, examAttempt } = makePrisma();
    traineeProfile.findUnique.mockResolvedValue({ id: 'tp-1', userId: 'u1' });
    exam.findFirst.mockResolvedValue({
      id: 'exam-1',
      title: 'Mock',
      courseId: null,
      licenseClass: 'B',
      language: 'en',
      passThreshold: 70,
      durationMin: 20,
      questionCount: 2,
    });
    examAttempt.findFirst.mockResolvedValue({ id: 'att-existing' });

    const service = new ExamAttemptService(prisma, makeAccess());
    await expect(service.startAttempt('u1', 'exam-1')).rejects.toBeInstanceOf(
      ConflictException,
    );
  });

  it('rejects starting when fewer active questions exist than exam.questionCount', async () => {
    const { prisma, traineeProfile, exam, examAttempt, question } =
      makePrisma();
    traineeProfile.findUnique.mockResolvedValue({ id: 'tp-1', userId: 'u1' });
    exam.findFirst.mockResolvedValue({
      id: 'exam-1',
      title: 'Mock',
      courseId: null,
      licenseClass: 'B',
      language: 'en',
      passThreshold: 70,
      durationMin: 20,
      questionCount: 5,
    });
    examAttempt.findFirst.mockResolvedValue(null);
    question.findMany.mockResolvedValue([
      makeQuestion('q1', 'Signs', 'q1-ok', 'q1-no'),
    ]);

    const service = new ExamAttemptService(prisma, makeAccess());
    await expect(service.startAttempt('u1', 'exam-1')).rejects.toBeInstanceOf(
      ConflictException,
    );
  });

  it('translates concurrent P2002 unique constraint violation into ConflictException', async () => {
    const { prisma, traineeProfile, exam, examAttempt, question } =
      makePrisma();
    traineeProfile.findUnique.mockResolvedValue({ id: 'tp-1', userId: 'u1' });
    exam.findFirst.mockResolvedValue({
      id: 'exam-1',
      title: 'Mock',
      courseId: null,
      licenseClass: 'B',
      language: 'en',
      passThreshold: 70,
      durationMin: 20,
      questionCount: 1,
    });
    examAttempt.findFirst.mockResolvedValue(null);
    question.findMany.mockResolvedValue([
      makeQuestion('q1', 'Signs', 'q1-ok', 'q1-no'),
    ]);
    examAttempt.create.mockRejectedValue({ code: 'P2002' });

    const service = new ExamAttemptService(prisma, makeAccess());
    await expect(service.startAttempt('u1', 'exam-1')).rejects.toBeInstanceOf(
      ConflictException,
    );
  });

  it('submits answers, computes score/pass/topicBreakdown on backend, and persists answers', async () => {
    const { prisma, traineeProfile, examAttempt, examAttemptAnswer } =
      makePrisma();
    traineeProfile.findUnique.mockResolvedValue({
      id: 'tp-1',
      userId: 'user-1',
    });
    examAttempt.findUnique.mockResolvedValue(makeAttemptRecord());
    examAttempt.updateMany.mockResolvedValue({ count: 1 });
    examAttemptAnswer.createMany.mockResolvedValue({ count: 3 });

    const service = new ExamAttemptService(prisma, makeAccess());
    const result = await service.submitAttempt('user-1', 'att-1', {
      answers: [
        { questionId: 'q1', selectedOptionId: 'q1-ok' }, // correct (Signs)
        { questionId: 'q2', selectedOptionId: 'q2-no' }, // incorrect (Safety)
        { questionId: 'q3', selectedOptionId: 'q3-ok' }, // correct (Signs)
      ],
    });

    expect(result.status).toBe(ExamAttemptStatus.SCORED);
    expect(result.totalQuestions).toBe(3);
    expect(result.correctCount).toBe(2);
    expect(result.incorrectCount).toBe(1);
    expect(result.unansweredCount).toBe(0);
    expect(result.score).toBe(66.67);
    expect(result.percentage).toBe(66.67);
    expect(result.passThreshold).toBe(66);
    expect(result.passed).toBe(true);
    expect(result.topicBreakdown).toEqual([
      {
        topic: 'Signs',
        total: 2,
        correct: 2,
        incorrect: 0,
        unanswered: 0,
        percentage: 100,
      },
      {
        topic: 'Safety',
        total: 1,
        correct: 0,
        incorrect: 1,
        unanswered: 0,
        percentage: 0,
      },
    ]);
    expect(result.questions[0].correctOptionId).toBe('q1-ok');
    expect(result.questions[0].explanation).toBe('Secret explanation for q1');
    expect(examAttemptAnswer.createMany).toHaveBeenCalledWith({
      data: expect.arrayContaining([
        expect.objectContaining({ questionId: 'q1', isCorrect: true }),
        expect.objectContaining({ questionId: 'q2', isCorrect: false }),
        expect.objectContaining({ questionId: 'q3', isCorrect: true }),
      ]),
    });
  });

  it('counts skipped questions as unanswered and fails when below passThreshold', async () => {
    const { prisma, traineeProfile, examAttempt, examAttemptAnswer } =
      makePrisma();
    traineeProfile.findUnique.mockResolvedValue({
      id: 'tp-1',
      userId: 'user-1',
    });
    examAttempt.findUnique.mockResolvedValue(makeAttemptRecord());
    examAttempt.updateMany.mockResolvedValue({ count: 1 });
    examAttemptAnswer.createMany.mockResolvedValue({ count: 3 });

    const service = new ExamAttemptService(prisma, makeAccess());
    const result = await service.submitAttempt('user-1', 'att-1', {
      answers: [{ questionId: 'q1', selectedOptionId: 'q1-ok' }],
    });

    expect(result.correctCount).toBe(1);
    expect(result.incorrectCount).toBe(0);
    expect(result.unansweredCount).toBe(2);
    expect(result.score).toBe(33.33);
    expect(result.passed).toBe(false);
  });

  it('rejects submitting answers for a question not in the attempt', async () => {
    const { prisma, traineeProfile, examAttempt } = makePrisma();
    traineeProfile.findUnique.mockResolvedValue({
      id: 'tp-1',
      userId: 'user-1',
    });
    examAttempt.findUnique.mockResolvedValue(makeAttemptRecord());

    const service = new ExamAttemptService(prisma, makeAccess());
    await expect(
      service.submitAttempt('user-1', 'att-1', {
        answers: [{ questionId: 'foreign-q', selectedOptionId: 'q1-ok' }],
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(examAttempt.updateMany).not.toHaveBeenCalled();
  });

  it('rejects submitting an option that belongs to another question', async () => {
    const { prisma, traineeProfile, examAttempt } = makePrisma();
    traineeProfile.findUnique.mockResolvedValue({
      id: 'tp-1',
      userId: 'user-1',
    });
    examAttempt.findUnique.mockResolvedValue(makeAttemptRecord());

    const service = new ExamAttemptService(prisma, makeAccess());
    await expect(
      service.submitAttempt('user-1', 'att-1', {
        answers: [{ questionId: 'q1', selectedOptionId: 'q2-ok' }],
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('rejects duplicate questionId entries in one submission', async () => {
    const { prisma, traineeProfile, examAttempt } = makePrisma();
    traineeProfile.findUnique.mockResolvedValue({
      id: 'tp-1',
      userId: 'user-1',
    });
    examAttempt.findUnique.mockResolvedValue(makeAttemptRecord());

    const service = new ExamAttemptService(prisma, makeAccess());
    await expect(
      service.submitAttempt('user-1', 'att-1', {
        answers: [
          { questionId: 'q1', selectedOptionId: 'q1-ok' },
          { questionId: 'q1', selectedOptionId: 'q1-no' },
        ],
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('forbids submitting another trainee’s attempt', async () => {
    const { prisma, traineeProfile, examAttempt } = makePrisma();
    traineeProfile.findUnique.mockResolvedValue({
      id: 'tp-other',
      userId: 'user-2',
    });
    examAttempt.findUnique.mockResolvedValue(makeAttemptRecord());

    const service = new ExamAttemptService(prisma, makeAccess());
    await expect(
      service.submitAttempt('user-2', 'att-1', {
        answers: [{ questionId: 'q1', selectedOptionId: 'q1-ok' }],
      }),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('rejects re-submitting an already-scored attempt', async () => {
    const { prisma, traineeProfile, examAttempt } = makePrisma();
    traineeProfile.findUnique.mockResolvedValue({
      id: 'tp-1',
      userId: 'user-1',
    });
    examAttempt.findUnique.mockResolvedValue(
      makeAttemptRecord({ status: ExamAttemptStatus.SCORED }),
    );

    const service = new ExamAttemptService(prisma, makeAccess());
    await expect(
      service.submitAttempt('user-1', 'att-1', {
        answers: [{ questionId: 'q1', selectedOptionId: 'q1-ok' }],
      }),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('rejects concurrent double-submission when atomic transition updates 0 rows', async () => {
    const { prisma, traineeProfile, examAttempt, examAttemptAnswer } =
      makePrisma();
    traineeProfile.findUnique.mockResolvedValue({
      id: 'tp-1',
      userId: 'user-1',
    });
    examAttempt.findUnique.mockResolvedValue(makeAttemptRecord());
    examAttempt.updateMany.mockResolvedValue({ count: 0 });

    const service = new ExamAttemptService(prisma, makeAccess());
    await expect(
      service.submitAttempt('user-1', 'att-1', {
        answers: [{ questionId: 'q1', selectedOptionId: 'q1-ok' }],
      }),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(examAttemptAnswer.createMany).not.toHaveBeenCalled();
  });

  it('blocks viewing result before submission so answer keys stay hidden', async () => {
    const { prisma, examAttempt } = makePrisma();
    examAttempt.findUnique.mockResolvedValue(makeAttemptRecord());

    const service = new ExamAttemptService(prisma, makeAccess());
    await expect(
      service.getResult('user-1', 'att-1', false),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('forbids trainees from reading another trainee’s attempt or result', async () => {
    const { prisma, examAttempt } = makePrisma();
    examAttempt.findUnique.mockResolvedValue(
      makeAttemptRecord({
        status: ExamAttemptStatus.SCORED,
        score: new Prisma.Decimal('100.00'),
        passed: true,
      }),
    );

    const service = new ExamAttemptService(prisma, makeAccess());
    await expect(
      service.getAttemptById('other-user', 'att-1', false),
    ).rejects.toBeInstanceOf(ForbiddenException);
    await expect(
      service.getResult('other-user', 'att-1', false),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('allows staff with canManage=true to read another trainee’s scored result', async () => {
    const { prisma, examAttempt } = makePrisma();
    examAttempt.findUnique.mockResolvedValue(
      makeAttemptRecord({
        status: ExamAttemptStatus.SCORED,
        score: new Prisma.Decimal('100.00'),
        correctCount: 3,
        incorrectCount: 0,
        unansweredCount: 0,
        passed: true,
      }),
    );

    const service = new ExamAttemptService(prisma, makeAccess());
    const result = await service.getResult('staff-user', 'att-1', true);
    expect(result.score).toBe(100);
    expect(result.passed).toBe(true);
  });

  it('returns paginated attempt history for the authenticated trainee', async () => {
    const { prisma, traineeProfile, examAttempt } = makePrisma();
    traineeProfile.findUnique.mockResolvedValue({
      id: 'tp-1',
      userId: 'user-1',
    });
    examAttempt.findMany.mockResolvedValue([
      {
        id: 'att-1',
        referenceId: 'SYN-EXA-00001',
        examId: 'exam-1',
        exam: {
          id: 'exam-1',
          referenceId: 'SYN-EXM-00001',
          title: 'Mock Exam',
          courseId: 'c1',
          licenseClass: 'B',
          language: 'en',
          passThreshold: 70,
          durationMin: 30,
        },
        status: ExamAttemptStatus.SCORED,
        totalQuestions: 10,
        correctCount: 8,
        incorrectCount: 2,
        unansweredCount: 0,
        score: new Prisma.Decimal('80.00'),
        passThreshold: 70,
        passed: true,
        startedAt: new Date('2026-12-20T09:00:00Z'),
        submittedAt: new Date('2026-12-20T09:20:00Z'),
        scoredAt: new Date('2026-12-20T09:20:00Z'),
      },
    ]);
    examAttempt.count.mockResolvedValue(1);

    const service = new ExamAttemptService(prisma, makeAccess());
    const history = await service.getMyHistory('user-1', {
      limit: 10,
      offset: 0,
    });

    expect(history.total).toBe(1);
    expect(history.data[0].score).toBe(80);
    expect(history.data[0].passed).toBe(true);
  });

  it('forbids trainee from viewing another trainee’s history, allows staff', async () => {
    const { prisma, traineeProfile, examAttempt } = makePrisma();
    traineeProfile.findUnique.mockResolvedValue({
      id: 'tp-2',
      userId: 'user-2',
    });
    examAttempt.findMany.mockResolvedValue([]);
    examAttempt.count.mockResolvedValue(0);

    const service = new ExamAttemptService(prisma, makeAccess());
    await expect(
      service.getTraineeHistory('user-1', 'tp-2', false, {}),
    ).rejects.toBeInstanceOf(ForbiddenException);

    const staffView = await service.getTraineeHistory('staff-1', 'tp-2', true, {
      limit: 20,
      offset: 0,
    });
    expect(staffView.traineeProfileId).toBe('tp-2');
    expect(staffView.total).toBe(0);
  });

  it('throws NotFound when active attempt does not exist', async () => {
    const { prisma, traineeProfile, examAttempt } = makePrisma();
    traineeProfile.findUnique.mockResolvedValue({
      id: 'tp-1',
      userId: 'user-1',
    });
    examAttempt.findFirst.mockResolvedValue(null);

    const service = new ExamAttemptService(prisma, makeAccess());
    await expect(
      service.getActiveAttempt('user-1', 'exam-1'),
    ).rejects.toBeInstanceOf(NotFoundException);
  });
});
