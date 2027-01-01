import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { randomInt } from 'crypto';
import {
  ContentPublishStatus,
  ExamAttemptStatus,
  Prisma,
} from '../../../../prisma/generated/client';
import { PrismaService } from '../../../prisma/prisma.service';
import { generateReferenceId } from '../../../utils/reference-id';
import {
  DEFAULT_MOCK_EXAM_QUESTION_COUNT,
  EXAM_ATTEMPT_REFERENCE_PREFIX,
} from '../shared/learning.constants';
import { LearningAccessService } from '../shared/learning-access.service';
import {
  ListAllExamAttemptsQueryDto,
  ListExamAttemptsQueryDto,
} from './dto/list-exam-attempts-query.dto';
import { SubmitExamAttemptDto } from './dto/submit-exam-attempt.dto';
import { OpsNotifyService } from '../../operations/ops-notify.service';

export interface TopicBreakdownItem {
  topic: string;
  total: number;
  correct: number;
  incorrect: number;
  unanswered: number;
  percentage: number;
}

const historyInclude = {
  exam: {
    select: {
      id: true,
      referenceId: true,
      title: true,
      courseId: true,
      licenseClass: true,
      language: true,
      passThreshold: true,
      durationMin: true,
    },
  },
} satisfies Prisma.ExamAttemptInclude;

type AttemptWithExamAndQuestions = Prisma.ExamAttemptGetPayload<{
  include: {
    traineeProfile: { select: { id: true; userId: true } };
    exam: {
      select: {
        id: true;
        referenceId: true;
        title: true;
        courseId: true;
        licenseClass: true;
        language: true;
        passThreshold: true;
        durationMin: true;
      };
    };
    attemptQuestions: {
      orderBy: { sortOrder: 'asc' };
      include: {
        question: {
          select: {
            id: true;
            referenceId: true;
            topic: true;
            difficulty: true;
            prompt: true;
            imageUrl: true;
            explanation: true;
            options: {
              orderBy: { sortOrder: 'asc' };
              select: {
                id: true;
                optionKey: true;
                text: true;
                isCorrect: true;
                sortOrder: true;
              };
            };
          };
        };
      };
    };
    answers: {
      select: {
        questionId: true;
        selectedOptionId: true;
        isCorrect: true;
        answeredAt: true;
      };
    };
  };
}>;

@Injectable()
export class ExamAttemptService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: LearningAccessService,
    private readonly notify?: OpsNotifyService,
  ) {}

  /**
   * Starts a new mock exam attempt for the authenticated trainee.
   * Samples active matching questions from the question bank, shuffles both
   * question order and option order, and persists the assignment transactionally.
   * Correct answers and explanations are never included in the response.
   */
  async startAttempt(userId: string, examId: string) {
    const ctx = await this.access.requireTraineeLearningContext(userId);
    this.access.assertMockExamAccess(ctx);
    const profile = { id: ctx.traineeProfileId, userId: ctx.userId };

    const exam = await this.prisma.client.exam.findFirst({
      where: {
        id: examId,
        status: ContentPublishStatus.PUBLISHED,
        OR: [{ courseId: null }, { course: { deletedAt: null } }],
      },
      select: {
        id: true,
        referenceId: true,
        title: true,
        courseId: true,
        licenseClass: true,
        licenseCategory: true,
        language: true,
        passThreshold: true,
        durationMin: true,
        questionCount: true,
      },
    });

    if (!exam) {
      throw new NotFoundException('Exam not found or not published');
    }

    this.access.assertCategoryMatch(
      ctx,
      exam.licenseCategory,
      exam.licenseClass,
    );

    const existingActive = await this.prisma.client.examAttempt.findFirst({
      where: {
        examId: exam.id,
        traineeProfileId: profile.id,
        status: ExamAttemptStatus.IN_PROGRESS,
      },
      select: { id: true },
    });

    if (existingActive) {
      throw new ConflictException(
        'You already have an active attempt for this exam',
      );
    }

    const eligibleQuestions = await this.loadEligibleQuestions(exam);
    if (eligibleQuestions.length === 0) {
      throw new ConflictException(
        'No active questions are available for this exam',
      );
    }

    const requestedCount =
      exam.questionCount ?? DEFAULT_MOCK_EXAM_QUESTION_COUNT;
    if (
      exam.questionCount !== null &&
      eligibleQuestions.length < exam.questionCount
    ) {
      throw new ConflictException(
        `Not enough active questions available (required ${exam.questionCount}, found ${eligibleQuestions.length})`,
      );
    }

    const selectedQuestions = shuffleArray(eligibleQuestions).slice(
      0,
      Math.min(eligibleQuestions.length, requestedCount),
    );

    const referenceId = await generateReferenceId(
      this.prisma.client,
      'examAttempt',
      EXAM_ATTEMPT_REFERENCE_PREFIX,
    );

    const startedAt = new Date();
    const assignmentDraft = selectedQuestions.map((question, idx) => {
      const shuffledOptions = shuffleArray(question.options);
      return {
        question,
        sortOrder: idx,
        shuffledOptions,
        shuffledOptionIds: shuffledOptions.map((o) => o.id),
      };
    });

    let createdAttempt: { id: string; referenceId: string; startedAt: Date };
    try {
      createdAttempt = await this.prisma.client.$transaction(async (tx) => {
        const attempt = await tx.examAttempt.create({
          data: {
            referenceId,
            examId: exam.id,
            traineeProfileId: profile.id,
            status: ExamAttemptStatus.IN_PROGRESS,
            totalQuestions: assignmentDraft.length,
            passThreshold: exam.passThreshold,
            startedAt,
          },
          select: { id: true, referenceId: true, startedAt: true },
        });

        await tx.examAttemptQuestion.createMany({
          data: assignmentDraft.map((item) => ({
            attemptId: attempt.id,
            questionId: item.question.id,
            sortOrder: item.sortOrder,
            shuffledOptionIds: item.shuffledOptionIds,
          })),
        });

        return attempt;
      });
    } catch (err) {
      if (isUniqueConstraintError(err)) {
        throw new ConflictException(
          'You already have an active attempt for this exam',
        );
      }
      throw err;
    }

    const timing = computeTiming(createdAttempt.startedAt, exam.durationMin);

    return {
      id: createdAttempt.id,
      referenceId: createdAttempt.referenceId,
      examId: exam.id,
      examTitle: exam.title,
      status: ExamAttemptStatus.IN_PROGRESS,
      totalQuestions: assignmentDraft.length,
      passThreshold: exam.passThreshold,
      durationMin: exam.durationMin,
      startedAt: createdAttempt.startedAt,
      expiresAt: timing.expiresAt,
      remainingSeconds: timing.remainingSeconds,
      questions: assignmentDraft.map((item) => ({
        id: item.question.id,
        referenceId: item.question.referenceId,
        topic: item.question.topic,
        difficulty: item.question.difficulty,
        prompt: item.question.prompt,
        imageUrl: item.question.imageUrl,
        sortOrder: item.sortOrder,
        options: item.shuffledOptions.map((opt, optIdx) => ({
          id: opt.id,
          optionKey: opt.optionKey,
          text: opt.text,
          sortOrder: optIdx,
        })),
      })),
    };
  }

  /** Returns the authenticated trainee's active (IN_PROGRESS) attempt for an exam. */
  async getActiveAttempt(userId: string, examId: string) {
    const profile = await this.requireTraineeProfile(userId);

    const attempt = await this.prisma.client.examAttempt.findFirst({
      where: {
        examId,
        traineeProfileId: profile.id,
        status: ExamAttemptStatus.IN_PROGRESS,
      },
      include: attemptDetailInclude,
    });

    if (!attempt) {
      throw new NotFoundException('No active attempt found for this exam');
    }

    return formatInProgressAttempt(attempt);
  }

  /**
   * Returns a single exam attempt. Trainees may only view their own attempts.
   * Answer keys and explanations are strictly omitted while IN_PROGRESS.
   */
  async getAttemptById(
    actorUserId: string,
    attemptId: string,
    canManage: boolean,
  ) {
    const attempt = await this.prisma.client.examAttempt.findUnique({
      where: { id: attemptId },
      include: attemptDetailInclude,
    });

    if (!attempt) throw new NotFoundException('Exam attempt not found');
    this.assertAttemptReadAccess(attempt, actorUserId, canManage);

    if (attempt.status === ExamAttemptStatus.IN_PROGRESS) {
      return formatInProgressAttempt(attempt);
    }

    return formatScoredResult(attempt);
  }

  /**
   * Submits answers for an IN_PROGRESS attempt owned by the authenticated trainee,
   * validates every questionId and selectedOptionId against the attempt assignment,
   * scores exclusively on the backend, and persists the result atomically.
   */
  async submitAttempt(
    userId: string,
    attemptId: string,
    dto: SubmitExamAttemptDto,
  ) {
    const profile = await this.requireTraineeProfile(userId);

    const result = await this.prisma.client.$transaction(async (tx) => {
      const attempt = await tx.examAttempt.findUnique({
        where: { id: attemptId },
        include: attemptDetailInclude,
      });

      if (!attempt) throw new NotFoundException('Exam attempt not found');
      if (attempt.traineeProfileId !== profile.id) {
        throw new ForbiddenException(
          'You can only submit your own exam attempt',
        );
      }
      if (attempt.status !== ExamAttemptStatus.IN_PROGRESS) {
        throw new ConflictException('Exam attempt has already been submitted');
      }
      const timing = computeTiming(attempt.startedAt, attempt.exam.durationMin);
      if (timing.expiresAt && timing.expiresAt.getTime() < Date.now()) {
        throw new BadRequestException('Exam time limit has expired');
      }

      const assignedByQuestionId = new Map(
        attempt.attemptQuestions.map((aq) => [aq.questionId, aq]),
      );

      const submittedByQuestionId = new Map<string, string>();
      for (const item of dto.answers) {
        if (submittedByQuestionId.has(item.questionId)) {
          throw new BadRequestException(
            `Duplicate answer submitted for question "${item.questionId}"`,
          );
        }

        const assigned = assignedByQuestionId.get(item.questionId);
        if (!assigned) {
          throw new BadRequestException(
            `Question "${item.questionId}" does not belong to this exam attempt`,
          );
        }

        const validOption = assigned.question.options.some(
          (opt) => opt.id === item.selectedOptionId,
        );
        if (!validOption) {
          throw new BadRequestException(
            `Selected option "${item.selectedOptionId}" is not valid for question "${item.questionId}"`,
          );
        }

        submittedByQuestionId.set(item.questionId, item.selectedOptionId);
      }

      const now = new Date();
      let correctCount = 0;
      let incorrectCount = 0;
      let unansweredCount = 0;

      const topicStats = new Map<
        string,
        {
          total: number;
          correct: number;
          incorrect: number;
          unanswered: number;
        }
      >();

      const answerRows: Prisma.ExamAttemptAnswerCreateManyInput[] = [];

      for (const aq of attempt.attemptQuestions) {
        const selectedOptionId = submittedByQuestionId.get(aq.questionId);
        const correctOption = aq.question.options.find((opt) => opt.isCorrect);
        const topic = aq.question.topic;

        const bucket = topicStats.get(topic) ?? {
          total: 0,
          correct: 0,
          incorrect: 0,
          unanswered: 0,
        };
        bucket.total++;

        let isCorrect = false;
        if (!selectedOptionId) {
          unansweredCount++;
          bucket.unanswered++;
        } else if (correctOption && selectedOptionId === correctOption.id) {
          correctCount++;
          bucket.correct++;
          isCorrect = true;
        } else {
          incorrectCount++;
          bucket.incorrect++;
        }

        topicStats.set(topic, bucket);

        answerRows.push({
          attemptId: attempt.id,
          questionId: aq.questionId,
          selectedOptionId: selectedOptionId ?? null,
          isCorrect,
          answeredAt: now,
        });
      }

      const totalQuestions = attempt.attemptQuestions.length;
      const score = calculatePercentage(correctCount, totalQuestions);
      const passThreshold = attempt.passThreshold ?? attempt.exam.passThreshold;
      const passed = score >= passThreshold;

      const topicBreakdown: TopicBreakdownItem[] = Array.from(
        topicStats.entries(),
      ).map(([topic, stats]) => ({
        topic,
        ...stats,
        percentage: calculatePercentage(stats.correct, stats.total),
      }));

      // Atomic conditional transition guards against concurrent double-submissions.
      const transition = await tx.examAttempt.updateMany({
        where: {
          id: attempt.id,
          status: ExamAttemptStatus.IN_PROGRESS,
        },
        data: {
          status: ExamAttemptStatus.SCORED,
          totalQuestions,
          correctCount,
          incorrectCount,
          unansweredCount,
          score: new Prisma.Decimal(score.toFixed(2)),
          passThreshold,
          passed,
          topicBreakdown: topicBreakdown as unknown as Prisma.InputJsonValue,
          submittedAt: now,
          scoredAt: now,
        },
      });

      if (transition.count === 0) {
        throw new ConflictException('Exam attempt has already been submitted');
      }

      await tx.examAttemptAnswer.createMany({ data: answerRows });

      const hydrated: AttemptWithExamAndQuestions = {
        ...attempt,
        status: ExamAttemptStatus.SCORED,
        totalQuestions,
        correctCount,
        incorrectCount,
        unansweredCount,
        score: new Prisma.Decimal(score.toFixed(2)),
        passThreshold,
        passed,
        topicBreakdown: topicBreakdown as unknown as Prisma.JsonValue,
        submittedAt: now,
        scoredAt: now,
        answers: answerRows.map((row) => ({
          questionId: row.questionId,
          selectedOptionId: row.selectedOptionId ?? null,
          isCorrect: row.isCorrect ?? false,
          answeredAt: now,
        })),
      };

      return formatScoredResult(hydrated);
    });

    if (this.notify) {
      await this.notify.notifyUser(
        userId,
        'Mock examination result',
        `Your mock exam score is ${result.score}% (${result.passed ? 'Pass' : 'Fail'}).`,
        'SYSTEM',
        attemptId,
      );
      const managers = await this.notify.registrarAndManagementIds();
      await this.notify.notifyMany(
        managers,
        'Mock examination result recorded',
        `A trainee scored ${result.score}% (${result.passed ? 'Pass' : 'Fail'}) on a mock exam.`,
        'SYSTEM',
        attemptId,
        userId,
      );
    }
    return result;
  }

  /**
   * Returns the graded result for a submitted/scored attempt.
   * Rejects IN_PROGRESS attempts so answer keys cannot leak prior to submission.
   */
  async getResult(actorUserId: string, attemptId: string, canManage: boolean) {
    const attempt = await this.prisma.client.examAttempt.findUnique({
      where: { id: attemptId },
      include: attemptDetailInclude,
    });

    if (!attempt) throw new NotFoundException('Exam attempt not found');
    this.assertAttemptReadAccess(attempt, actorUserId, canManage);

    if (attempt.status === ExamAttemptStatus.IN_PROGRESS) {
      throw new ConflictException('Exam attempt has not been submitted yet');
    }

    return formatScoredResult(attempt);
  }

  /** Paginated mock exam attempt history for the authenticated trainee. */
  async getMyHistory(userId: string, query: ListExamAttemptsQueryDto) {
    const profile = await this.requireTraineeProfile(userId);
    return this.findHistory(profile.id, query);
  }

  /**
   * Staff view of a trainee's mock exam attempt history.
   * Trainees may only view their own history.
   */
  async getTraineeHistory(
    actorUserId: string,
    traineeProfileId: string,
    canManage: boolean,
    query: ListExamAttemptsQueryDto,
  ) {
    const target = await this.prisma.client.traineeProfile.findUnique({
      where: { id: traineeProfileId },
      select: { id: true, userId: true },
    });
    if (!target) throw new NotFoundException('Trainee profile not found');

    if (!canManage && target.userId !== actorUserId) {
      throw new ForbiddenException(
        'You can only access your own mock exam history',
      );
    }

    const result = await this.findHistory(target.id, query);
    return {
      traineeProfileId: target.id,
      ...result,
    };
  }

  /** Staff list of attempts across trainees, newest first. */
  async listAll(query: ListAllExamAttemptsQueryDto) {
    const limit = Math.min(query.limit ?? 20, 100);
    const offset = query.offset ?? 0;
    const where: Prisma.ExamAttemptWhereInput = {
      ...(query.traineeProfileId
        ? { traineeProfileId: query.traineeProfileId }
        : {}),
      ...(query.examId ? { examId: query.examId } : {}),
      ...(query.status ? { status: query.status } : {}),
      ...(query.courseId ? { exam: { courseId: query.courseId } } : {}),
    };
    const [rows, total] = await this.prisma.client.$transaction([
      this.prisma.client.examAttempt.findMany({
        where,
        select: {
          id: true,
          referenceId: true,
          examId: true,
          status: true,
          score: true,
          passed: true,
          startedAt: true,
          submittedAt: true,
          scoredAt: true,
          exam: {
            select: { id: true, title: true, licenseCategory: true },
          },
          traineeProfile: {
            select: {
              id: true,
              user: { select: { id: true, name: true, referenceId: true } },
            },
          },
        },
        orderBy: { startedAt: 'desc' },
        take: limit,
        skip: offset,
      }),
      this.prisma.client.examAttempt.count({ where }),
    ]);
    return {
      data: rows.map(({ traineeProfile, score, ...row }) => ({
        ...row,
        score: score !== null ? Number(score) : null,
        trainee: {
          traineeProfileId: traineeProfile.id,
          userId: traineeProfile.user.id,
          referenceId: traineeProfile.user.referenceId,
          name: traineeProfile.user.name,
        },
      })),
      total,
      limit,
      offset,
    };
  }

  private async findHistory(
    traineeProfileId: string,
    query: ListExamAttemptsQueryDto,
  ) {
    const limit = Math.min(query.limit ?? 20, 100);
    const offset = query.offset ?? 0;

    const where: Prisma.ExamAttemptWhereInput = {
      traineeProfileId,
      ...(query.examId ? { examId: query.examId } : {}),
      ...(query.status ? { status: query.status } : {}),
      ...(query.courseId ? { exam: { courseId: query.courseId } } : {}),
    };

    const [rows, total] = await this.prisma.client.$transaction([
      this.prisma.client.examAttempt.findMany({
        where,
        include: historyInclude,
        orderBy: { startedAt: 'desc' },
        take: limit,
        skip: offset,
      }),
      this.prisma.client.examAttempt.count({ where }),
    ]);

    return {
      data: rows.map((row) => ({
        id: row.id,
        referenceId: row.referenceId,
        examId: row.examId,
        exam: row.exam,
        status: row.status,
        totalQuestions: row.totalQuestions,
        correctCount: row.correctCount,
        incorrectCount: row.incorrectCount,
        unansweredCount: row.unansweredCount,
        score: row.score !== null ? Number(row.score) : null,
        percentage: row.score !== null ? Number(row.score) : null,
        passThreshold: row.passThreshold ?? row.exam.passThreshold,
        passed: row.passed,
        startedAt: row.startedAt,
        submittedAt: row.submittedAt,
        scoredAt: row.scoredAt,
      })),
      total,
      limit,
      offset,
    };
  }

  private async loadEligibleQuestions(exam: {
    courseId: string | null;
    licenseClass: Prisma.QuestionWhereInput['licenseClass'];
    licenseCategory?: Prisma.QuestionWhereInput['licenseCategory'];
    language: string;
  }) {
    const where: Prisma.QuestionWhereInput = {
      isActive: true,
      language: exam.language,
      AND: [
        ...(exam.licenseCategory
          ? [
              {
                OR: [
                  { licenseCategory: exam.licenseCategory },
                  { licenseCategory: null },
                ],
              },
            ]
          : []),
        ...(exam.courseId
          ? [
              {
                OR: [
                  { courseId: exam.courseId },
                  { module: { courseId: exam.courseId } },
                  { lesson: { module: { courseId: exam.courseId } } },
                ],
              },
            ]
          : exam.licenseClass
            ? [
                {
                  OR: [
                    { licenseClass: exam.licenseClass },
                    { licenseClass: null },
                  ],
                },
              ]
            : []),
      ],
    };

    const rows = await this.prisma.client.question.findMany({
      where,
      select: {
        id: true,
        referenceId: true,
        topic: true,
        difficulty: true,
        prompt: true,
        imageUrl: true,
        options: {
          orderBy: { sortOrder: 'asc' },
          select: {
            id: true,
            optionKey: true,
            text: true,
            isCorrect: true,
            sortOrder: true,
          },
        },
      },
    });

    // Guard against legacy/incomplete rows without >= 2 options and exactly 1 correct answer.
    return rows.filter((q) => {
      const correctCount = q.options.filter((o) => o.isCorrect).length;
      return q.options.length >= 2 && correctCount === 1;
    });
  }

  private assertAttemptReadAccess(
    attempt: { traineeProfile: { userId: string } },
    actorUserId: string,
    canManage: boolean,
  ) {
    if (!canManage && attempt.traineeProfile.userId !== actorUserId) {
      throw new ForbiddenException(
        'You can only access your own mock exam attempts',
      );
    }
  }

  private async requireTraineeProfile(userId: string) {
    const profile = await this.prisma.client.traineeProfile.findUnique({
      where: { userId },
      select: { id: true, userId: true },
    });
    if (!profile) {
      throw new ForbiddenException(
        'A trainee profile is required to take mock exams',
      );
    }
    return profile;
  }
}

const attemptDetailInclude = {
  traineeProfile: { select: { id: true, userId: true } },
  exam: {
    select: {
      id: true,
      referenceId: true,
      title: true,
      courseId: true,
      licenseClass: true,
      language: true,
      passThreshold: true,
      durationMin: true,
    },
  },
  attemptQuestions: {
    orderBy: { sortOrder: 'asc' as const },
    include: {
      question: {
        select: {
          id: true,
          referenceId: true,
          topic: true,
          difficulty: true,
          prompt: true,
          imageUrl: true,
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
        },
      },
    },
  },
  answers: {
    select: {
      questionId: true,
      selectedOptionId: true,
      isCorrect: true,
      answeredAt: true,
    },
  },
} satisfies Prisma.ExamAttemptInclude;

function orderOptionsByShuffledIds<T extends { id: string }>(
  options: T[],
  shuffledOptionIds: Prisma.JsonValue,
): T[] {
  if (!Array.isArray(shuffledOptionIds)) return options;
  const byId = new Map(options.map((opt) => [opt.id, opt]));
  const ordered: T[] = [];
  for (const id of shuffledOptionIds) {
    if (typeof id === 'string') {
      const found = byId.get(id);
      if (found) {
        ordered.push(found);
        byId.delete(id);
      }
    }
  }
  for (const leftover of byId.values()) {
    ordered.push(leftover);
  }
  return ordered;
}

function computeTiming(startedAt: Date, durationMin: number | null) {
  if (!durationMin) {
    return { expiresAt: null, remainingSeconds: null };
  }
  const expiresAt = new Date(startedAt.getTime() + durationMin * 60_000);
  const remainingSeconds = Math.max(
    0,
    Math.floor((expiresAt.getTime() - Date.now()) / 1000),
  );
  return { expiresAt, remainingSeconds };
}

function formatInProgressAttempt(attempt: AttemptWithExamAndQuestions) {
  const timing = computeTiming(attempt.startedAt, attempt.exam.durationMin);

  return {
    id: attempt.id,
    referenceId: attempt.referenceId,
    examId: attempt.examId,
    examTitle: attempt.exam.title,
    status: attempt.status,
    totalQuestions: attempt.totalQuestions || attempt.attemptQuestions.length,
    passThreshold: attempt.passThreshold ?? attempt.exam.passThreshold,
    durationMin: attempt.exam.durationMin,
    startedAt: attempt.startedAt,
    expiresAt: timing.expiresAt,
    remainingSeconds: timing.remainingSeconds,
    questions: attempt.attemptQuestions.map((aq) => {
      const orderedOptions = orderOptionsByShuffledIds(
        aq.question.options,
        aq.shuffledOptionIds,
      );
      return {
        id: aq.question.id,
        referenceId: aq.question.referenceId,
        topic: aq.question.topic,
        difficulty: aq.question.difficulty,
        prompt: aq.question.prompt,
        imageUrl: aq.question.imageUrl,
        sortOrder: aq.sortOrder,
        // Never expose isCorrect or explanation while IN_PROGRESS.
        options: orderedOptions.map((opt, idx) => ({
          id: opt.id,
          optionKey: opt.optionKey,
          text: opt.text,
          sortOrder: idx,
        })),
      };
    }),
  };
}

function formatScoredResult(attempt: AttemptWithExamAndQuestions) {
  const answerByQuestionId = new Map(
    attempt.answers.map((a) => [a.questionId, a]),
  );
  const numericScore = attempt.score !== null ? Number(attempt.score) : 0;

  return {
    id: attempt.id,
    referenceId: attempt.referenceId,
    examId: attempt.examId,
    exam: attempt.exam,
    traineeProfileId: attempt.traineeProfileId,
    status: attempt.status,
    totalQuestions: attempt.totalQuestions || attempt.attemptQuestions.length,
    correctCount: attempt.correctCount ?? 0,
    incorrectCount: attempt.incorrectCount ?? 0,
    unansweredCount: attempt.unansweredCount ?? 0,
    score: numericScore,
    percentage: numericScore,
    passThreshold: attempt.passThreshold ?? attempt.exam.passThreshold,
    passed: attempt.passed ?? false,
    topicBreakdown: attempt.topicBreakdown ?? [],
    startedAt: attempt.startedAt,
    submittedAt: attempt.submittedAt,
    scoredAt: attempt.scoredAt,
    questions: attempt.attemptQuestions.map((aq) => {
      const orderedOptions = orderOptionsByShuffledIds(
        aq.question.options,
        aq.shuffledOptionIds,
      );
      const answer = answerByQuestionId.get(aq.questionId);
      const correctOption = orderedOptions.find((o) => o.isCorrect);

      return {
        id: aq.question.id,
        referenceId: aq.question.referenceId,
        topic: aq.question.topic,
        difficulty: aq.question.difficulty,
        prompt: aq.question.prompt,
        imageUrl: aq.question.imageUrl,
        explanation: aq.question.explanation,
        sortOrder: aq.sortOrder,
        selectedOptionId: answer?.selectedOptionId ?? null,
        correctOptionId: correctOption?.id ?? null,
        isCorrect: answer?.isCorrect ?? false,
        options: orderedOptions.map((opt, idx) => ({
          id: opt.id,
          optionKey: opt.optionKey,
          text: opt.text,
          isCorrect: opt.isCorrect,
          sortOrder: idx,
        })),
      };
    }),
  };
}

export function calculatePercentage(correct: number, total: number): number {
  if (total <= 0) return 0;
  return Math.round((correct / total) * 10000) / 100;
}

function shuffleArray<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    const tmp = copy[i];
    copy[i] = copy[j];
    copy[j] = tmp;
  }
  return copy;
}

function isUniqueConstraintError(err: unknown): boolean {
  if (err === null || typeof err !== 'object') return false;
  return (err as { code?: string }).code === 'P2002';
}
