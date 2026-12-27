import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
} from '@nestjs/common';
import {
  EnrollmentStatus,
  LicenseClass,
  PracticalAssessmentStatus,
  SessionStatus,
  SkillProficiencyLevel,
} from '../../../../prisma/generated/client';
import { PracticalAssessmentService } from '../../../../src/modules/learning/practical-assessments/practical-assessment.service';
import type { PrismaService } from '../../../../src/prisma/prisma.service';

let seq = 1;
jest.mock('../../../../src/utils/reference-id', () => ({
  generateReferenceId: jest.fn(
    async (_prisma: unknown, _t: unknown, p: string) =>
      `SYN-${p}-${String(seq++).padStart(5, '0')}`,
  ),
}));

describe('PracticalAssessmentService', () => {
  let service: PracticalAssessmentService;
  let prismaClient: {
    trainingSession: { findUnique: jest.Mock; findFirst: jest.Mock };
    traineeProfile: { findFirst: jest.Mock };
    competencyChecklist: { findUnique: jest.Mock };
    enrollment: { findFirst: jest.Mock };
    practicalAssessment: {
      findUnique: jest.Mock;
      findUniqueOrThrow: jest.Mock;
      findMany: jest.Mock;
      create: jest.Mock;
      updateMany: jest.Mock;
      count: jest.Mock;
    };
    skillScore: {
      deleteMany: jest.Mock;
      createMany: jest.Mock;
      count: jest.Mock;
    };
    referenceSequence: { upsert: jest.Mock };
    $transaction: jest.Mock;
  };
  let refCounter: number;

  beforeEach(() => {
    refCounter = 1;
    prismaClient = {
      trainingSession: { findUnique: jest.fn(), findFirst: jest.fn() },
      traineeProfile: { findFirst: jest.fn() },
      competencyChecklist: { findUnique: jest.fn() },
      enrollment: { findFirst: jest.fn() },
      practicalAssessment: {
        findUnique: jest.fn(),
        findUniqueOrThrow: jest.fn(),
        findMany: jest.fn(),
        create: jest.fn(),
        updateMany: jest.fn(),
        count: jest.fn().mockResolvedValue(0),
      },
      skillScore: {
        deleteMany: jest.fn(),
        createMany: jest.fn(),
        count: jest.fn().mockResolvedValue(0),
      },
      referenceSequence: {
        upsert: jest.fn().mockImplementation(async () => ({
          lastNumber: refCounter++,
        })),
      },
      $transaction: jest.fn(),
    };

    prismaClient.$transaction.mockImplementation(async (arg: unknown) => {
      if (typeof arg === 'function') {
        return (arg as (tx: typeof prismaClient) => Promise<unknown>)(
          prismaClient,
        );
      }
      return Promise.all(arg as Promise<unknown>[]);
    });

    service = new PracticalAssessmentService({
      client: prismaClient,
    } as unknown as PrismaService);
  });

  it('creates a draft practical assessment for an assigned trainer and matching trainee/license class', async () => {
    prismaClient.trainingSession.findUnique.mockResolvedValue({
      id: 'sess-1',
      trainerUserId: 'trainer-1',
      traineeUserId: 'trainee-user-1',
      status: SessionStatus.CHECKED_IN,
      booking: {
        enrollment: {
          id: 'enr-1',
          licenseClass: LicenseClass.B,
          status: EnrollmentStatus.IN_TRAINING,
        },
      },
    });
    prismaClient.traineeProfile.findFirst.mockResolvedValue({
      id: 'tp-1',
      userId: 'trainee-user-1',
    });
    prismaClient.competencyChecklist.findUnique.mockResolvedValue({
      id: 'chk-1',
      licenseClass: LicenseClass.B,
      passThreshold: 70,
      isActive: true,
      items: [{ id: 'skl-1', maxScore: 4, isActive: true }],
    });
    prismaClient.practicalAssessment.findUnique.mockResolvedValue(null);
    prismaClient.practicalAssessment.create.mockResolvedValue({
      id: 'pa-1',
      status: PracticalAssessmentStatus.DRAFT,
      licenseClass: LicenseClass.B,
      trainerUserId: 'trainer-1',
      traineeProfileId: 'tp-1',
      sessionId: 'sess-1',
    });

    const result = await service.createAssessment(
      'trainer-1',
      {
        sessionId: 'sess-1',
        traineeProfileId: 'tp-1',
        checklistId: 'chk-1',
      },
      false,
    );

    expect(result.status).toBe(PracticalAssessmentStatus.DRAFT);
    expect(prismaClient.practicalAssessment.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          checklistId: 'chk-1',
          sessionId: 'sess-1',
          traineeProfileId: 'tp-1',
          trainerUserId: 'trainer-1',
          licenseClass: LicenseClass.B,
          passThreshold: 70,
        }),
      }),
    );
  });

  it('rejects cancelled training sessions and unauthorized trainers', async () => {
    prismaClient.trainingSession.findUnique.mockResolvedValue({
      id: 'sess-1',
      trainerUserId: 'trainer-1',
      traineeUserId: 'trainee-user-1',
      status: SessionStatus.CANCELLED,
    });

    await expect(
      service.createAssessment(
        'trainer-1',
        { sessionId: 'sess-1', traineeProfileId: 'tp-1', checklistId: 'chk-1' },
        false,
      ),
    ).rejects.toThrow(BadRequestException);

    prismaClient.trainingSession.findUnique.mockResolvedValue({
      id: 'sess-1',
      trainerUserId: 'trainer-1',
      traineeUserId: 'trainee-user-1',
      status: SessionStatus.COMPLETED,
    });

    await expect(
      service.createAssessment(
        'other-trainer',
        { sessionId: 'sess-1', traineeProfileId: 'tp-1', checklistId: 'chk-1' },
        false,
      ),
    ).rejects.toThrow(ForbiddenException);
  });

  it('computes score, percentage, pass/fail server-side and excludes N/A items', async () => {
    prismaClient.practicalAssessment.findUnique.mockResolvedValue({
      id: 'pa-1',
      sessionId: 'sess-1',
      traineeProfileId: 'tp-1',
      trainerUserId: 'trainer-1',
      status: PracticalAssessmentStatus.DRAFT,
      passThreshold: 70,
      checklist: {
        items: [
          { id: 'skl-1', maxScore: 4 },
          { id: 'skl-2', maxScore: 4 },
          { id: 'skl-3', maxScore: 4 },
        ],
      },
    });
    prismaClient.practicalAssessment.updateMany.mockResolvedValue({ count: 1 });
    prismaClient.practicalAssessment.findUniqueOrThrow.mockResolvedValue({
      id: 'pa-1',
      status: PracticalAssessmentStatus.SUBMITTED,
      totalScore: 6,
      maxScore: 8,
      percentage: 75,
      passed: true,
    });

    const result = await service.submitAssessment(
      'trainer-1',
      'pa-1',
      {
        evaluations: [
          {
            skillId: 'skl-1',
            level: SkillProficiencyLevel.INDEPENDENT, // 4/4
            comment: 'Great mirror use',
          },
          {
            skillId: 'skl-2',
            score: 2, // 2/4 -> DEVELOPING
          },
          {
            skillId: 'skl-3',
            isNotApplicable: true, // excluded from maxScore (8 instead of 12)
          },
        ],
        trainerFeedback: 'Solid drive overall.',
      },
      false,
    );

    expect(prismaClient.practicalAssessment.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          status: PracticalAssessmentStatus.SUBMITTED,
          totalScore: 6,
          maxScore: 8,
          percentage: 75,
          passed: true,
        }),
      }),
    );
    expect(result.passed).toBe(true);
  });

  it('rejects missing evaluations, out-of-range scores, and re-submission of submitted assessments', async () => {
    prismaClient.practicalAssessment.findUnique.mockResolvedValue({
      id: 'pa-1',
      trainerUserId: 'trainer-1',
      status: PracticalAssessmentStatus.DRAFT,
      passThreshold: 70,
      checklist: {
        items: [
          { id: 'skl-1', maxScore: 4 },
          { id: 'skl-2', maxScore: 4 },
        ],
      },
    });

    // Missing skl-2
    await expect(
      service.submitAssessment(
        'trainer-1',
        'pa-1',
        { evaluations: [{ skillId: 'skl-1', score: 3 }] },
        false,
      ),
    ).rejects.toThrow(BadRequestException);

    // Out of range score
    await expect(
      service.submitAssessment(
        'trainer-1',
        'pa-1',
        {
          evaluations: [
            { skillId: 'skl-1', score: 5 },
            { skillId: 'skl-2', score: 3 },
          ],
        },
        false,
      ),
    ).rejects.toThrow(BadRequestException);

    // Already submitted
    prismaClient.practicalAssessment.findUnique.mockResolvedValue({
      id: 'pa-1',
      trainerUserId: 'trainer-1',
      status: PracticalAssessmentStatus.SUBMITTED,
      checklist: { items: [{ id: 'skl-1', maxScore: 4 }] },
    });

    await expect(
      service.submitAssessment(
        'trainer-1',
        'pa-1',
        { evaluations: [{ skillId: 'skl-1', score: 3 }] },
        false,
      ),
    ).rejects.toThrow(ConflictException);
  });

  it('blocks unauthorized trainers from viewing another trainee history', async () => {
    prismaClient.traineeProfile.findFirst.mockResolvedValue({
      id: 'tp-1',
      userId: 'trainee-user-1',
    });
    prismaClient.trainingSession.findFirst.mockResolvedValue(null);

    await expect(
      service.getTraineeHistory('other-trainer', 'tp-1', {}, false),
    ).rejects.toThrow(ForbiddenException);
  });
});
