import { ExamAttemptStatus } from '../../../../prisma/generated/client';
import { LearningPerformanceService } from '../../../../src/modules/learning/performance/learning-performance.service';
import { LearningAccessService } from '../../../../src/modules/learning/shared/learning-access.service';
import { PrismaService } from '../../../../src/prisma/prisma.service';

function makeAccess() {
  return {
    requireTraineeLearningContext: jest.fn().mockResolvedValue({
      traineeProfileId: 'tp-1',
      userId: 'u1',
      status: 'ENROLLED',
      licenseCategory: 'AUTO',
      licenseClass: 'B',
      enrollmentId: 'enr-1',
    }),
  } as unknown as LearningAccessService;
}

describe('LearningPerformanceService', () => {
  it('summarizes trainee exam pass rate and topic performance', async () => {
    const examAttempt = {
      findMany: jest.fn().mockResolvedValue([
        {
          id: 'a1',
          examId: 'e1',
          score: 80,
          passed: true,
          scoredAt: new Date(),
          topicBreakdown: [
            { topic: 'Signs', total: 2, correct: 2, incorrect: 0 },
          ],
          exam: {
            id: 'e1',
            title: 'Mock',
            licenseCategory: 'AUTO',
            passThreshold: 70,
          },
        },
        {
          id: 'a2',
          examId: 'e1',
          score: 40,
          passed: false,
          scoredAt: new Date(),
          topicBreakdown: [
            { topic: 'Signs', total: 2, correct: 0, incorrect: 2 },
          ],
          exam: {
            id: 'e1',
            title: 'Mock',
            licenseCategory: 'AUTO',
            passThreshold: 70,
          },
        },
      ]),
    };
    const prisma = { client: { examAttempt } } as unknown as PrismaService;
    const service = new LearningPerformanceService(prisma, makeAccess());

    const result = await service.myExamPerformance('u1');

    expect(result.summary.attempts).toBe(2);
    expect(result.summary.passed).toBe(1);
    expect(result.summary.passRate).toBe(50);
    expect(result.summary.averageScore).toBe(60);
    expect(result.topicPerformance).toEqual([
      {
        topic: 'Signs',
        total: 4,
        correct: 2,
        incorrect: 2,
        percentage: 50,
      },
    ]);
  });

  it('computes management exam performance summary math', async () => {
    const examAttempt = {
      findMany: jest.fn().mockResolvedValue([
        {
          score: 100,
          passed: true,
          examId: 'e1',
          traineeProfileId: 'tp1',
          exam: { title: 'A', licenseCategory: 'AUTO' },
        },
        {
          score: 50,
          passed: false,
          examId: 'e1',
          traineeProfileId: 'tp2',
          exam: { title: 'A', licenseCategory: 'AUTO' },
        },
        {
          score: 80,
          passed: true,
          examId: 'e1',
          traineeProfileId: 'tp3',
          exam: { title: 'A', licenseCategory: 'AUTO' },
        },
      ]),
    };
    const prisma = { client: { examAttempt } } as unknown as PrismaService;
    const service = new LearningPerformanceService(prisma, makeAccess());

    const result = await service.examPerformanceSummary({ examId: 'e1' });

    expect(result.summary.attempts).toBe(3);
    expect(result.summary.passed).toBe(2);
    expect(result.summary.passRate).toBe(66.67);
    expect(result.summary.averageScore).toBe(76.67);
    expect(examAttempt.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          status: ExamAttemptStatus.SCORED,
          examId: 'e1',
        }),
      }),
    );
  });

  it('averages lesson completion across trainees and courses', async () => {
    const course = {
      findMany: jest.fn().mockResolvedValue([
        {
          id: 'c1',
          title: 'Theory',
          licenseCategory: 'AUTO',
          modules: [{ lessons: [{ id: 'l1' }, { id: 'l2' }] }],
        },
      ]),
    };
    const traineeProfile = {
      findMany: jest.fn().mockResolvedValue([{ id: 'tp1' }, { id: 'tp2' }]),
    };
    const lessonProgress = {
      count: jest.fn().mockResolvedValueOnce(2).mockResolvedValueOnce(1),
    };
    const prisma = {
      client: { course, traineeProfile, lessonProgress },
    } as unknown as PrismaService;
    const service = new LearningPerformanceService(prisma, makeAccess());

    const result = await service.progressPerformanceSummary({});

    expect(result.data).toHaveLength(2);
    expect(result.data[0].completionPct).toBe(100);
    expect(result.data[1].completionPct).toBe(50);
    expect(result.summary.averageCompletionPct).toBe(75);
  });
});
