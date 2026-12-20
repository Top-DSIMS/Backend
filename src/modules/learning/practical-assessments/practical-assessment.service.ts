import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  EnrollmentStatus,
  PracticalAssessmentStatus,
  Prisma,
  SessionStatus,
  SkillProficiencyLevel,
} from '../../../../prisma/generated/client';
import { PrismaService } from '../../../prisma/prisma.service';
import { generateReferenceId } from '../../../utils/reference-id';
import {
  PRACTICAL_ASSESSMENT_REFERENCE_PREFIX,
  SKILL_SCORE_REFERENCE_PREFIX,
} from '../shared/learning.constants';
import { CreatePracticalAssessmentDto } from './dto/create-practical-assessment.dto';
import { ListPracticalAssessmentsQueryDto } from './dto/list-practical-assessments-query.dto';
import {
  CompetencyEvaluationItemDto,
  SubmitPracticalAssessmentDto,
} from './dto/submit-practical-assessment.dto';

const INELIGIBLE_SESSION_STATUSES: SessionStatus[] = [
  SessionStatus.CANCELLED,
  SessionStatus.NO_SHOW,
  SessionStatus.WEATHER_CANCELLED,
];

const LEVEL_TO_BASE_SCORE: Record<SkillProficiencyLevel, number> = {
  [SkillProficiencyLevel.NOT_YET]: 1,
  [SkillProficiencyLevel.DEVELOPING]: 2,
  [SkillProficiencyLevel.COMPETENT]: 3,
  [SkillProficiencyLevel.INDEPENDENT]: 4,
};

const assessmentDetailInclude = {
  checklist: {
    select: {
      id: true,
      referenceId: true,
      title: true,
      description: true,
      licenseClass: true,
      passThreshold: true,
      items: {
        where: { isActive: true },
        orderBy: [{ sortOrder: 'asc' as const }, { createdAt: 'asc' as const }],
      },
    },
  },
  session: {
    select: {
      id: true,
      referenceId: true,
      startAt: true,
      endAt: true,
      status: true,
      trainerUserId: true,
      traineeUserId: true,
    },
  },
  traineeProfile: {
    select: {
      id: true,
      referenceId: true,
      userId: true,
    },
  },
  trainer: {
    select: {
      id: true,
      referenceId: true,
      name: true,
    },
  },
  scores: {
    include: {
      skill: {
        select: {
          id: true,
          referenceId: true,
          skillGroup: true,
          name: true,
          description: true,
          maxScore: true,
          sortOrder: true,
        },
      },
    },
    orderBy: { skill: { sortOrder: 'asc' as const } },
  },
} satisfies Prisma.PracticalAssessmentInclude;

const assessmentSummaryInclude = {
  checklist: {
    select: {
      id: true,
      referenceId: true,
      title: true,
      licenseClass: true,
    },
  },
  session: {
    select: {
      id: true,
      referenceId: true,
      startAt: true,
      endAt: true,
      status: true,
    },
  },
  trainer: {
    select: {
      id: true,
      referenceId: true,
      name: true,
    },
  },
  _count: {
    select: { scores: true },
  },
} satisfies Prisma.PracticalAssessmentInclude;

@Injectable()
export class PracticalAssessmentService {
  constructor(private readonly prisma: PrismaService) {}

  async createAssessment(
    actorUserId: string,
    dto: CreatePracticalAssessmentDto,
    isAdmin: boolean,
  ) {
    const session = await this.prisma.client.trainingSession.findUnique({
      where: { id: dto.sessionId },
      include: {
        booking: {
          include: {
            enrollment: {
              select: { id: true, licenseClass: true, status: true },
            },
          },
        },
      },
    });
    if (!session) {
      throw new NotFoundException('Training session not found');
    }

    if (INELIGIBLE_SESSION_STATUSES.includes(session.status)) {
      throw new BadRequestException(
        `Cannot assess a training session with status ${session.status}`,
      );
    }

    if (!isAdmin && session.trainerUserId !== actorUserId) {
      throw new ForbiddenException(
        'You are not the assigned trainer for this training session',
      );
    }

    const traineeProfile = await this.prisma.client.traineeProfile.findFirst({
      where: { id: dto.traineeProfileId, deletedAt: null },
      select: { id: true, userId: true },
    });
    if (!traineeProfile) {
      throw new NotFoundException('Trainee profile not found');
    }

    if (session.traineeUserId !== traineeProfile.userId) {
      throw new BadRequestException(
        'Selected trainee does not match the training session',
      );
    }

    const checklist = await this.prisma.client.competencyChecklist.findUnique({
      where: { id: dto.checklistId },
      include: {
        items: {
          where: { isActive: true },
          orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
        },
      },
    });
    if (!checklist) {
      throw new NotFoundException('Competency checklist not found');
    }
    if (!checklist.isActive) {
      throw new BadRequestException('Competency checklist is inactive');
    }
    if (checklist.items.length === 0) {
      throw new BadRequestException(
        'Competency checklist has no active criteria',
      );
    }

    await this.assertTraineeMatchesLicenseClass(
      traineeProfile.id,
      checklist.licenseClass,
      session.booking?.enrollment ?? null,
    );

    const existing = await this.prisma.client.practicalAssessment.findUnique({
      where: {
        sessionId_traineeProfileId: {
          sessionId: session.id,
          traineeProfileId: traineeProfile.id,
        },
      },
      select: { id: true },
    });
    if (existing) {
      throw new ConflictException(
        'A practical assessment already exists for this trainee and training session',
      );
    }

    const referenceId = await generateReferenceId(
      this.prisma.client,
      'practicalAssessment',
      PRACTICAL_ASSESSMENT_REFERENCE_PREFIX,
    );

    return this.prisma.client.practicalAssessment.create({
      data: {
        referenceId,
        checklistId: checklist.id,
        sessionId: session.id,
        traineeProfileId: traineeProfile.id,
        trainerUserId: session.trainerUserId,
        licenseClass: checklist.licenseClass,
        status: PracticalAssessmentStatus.DRAFT,
        passThreshold: dto.passThreshold ?? checklist.passThreshold,
      },
      include: assessmentDetailInclude,
    });
  }

  async submitAssessment(
    actorUserId: string,
    assessmentId: string,
    dto: SubmitPracticalAssessmentDto,
    isAdmin: boolean,
  ) {
    const assessment = await this.prisma.client.practicalAssessment.findUnique({
      where: { id: assessmentId },
      include: {
        checklist: {
          include: {
            items: {
              where: { isActive: true },
              orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
            },
          },
        },
      },
    });

    if (!assessment) {
      throw new NotFoundException('Practical assessment not found');
    }

    if (!isAdmin && assessment.trainerUserId !== actorUserId) {
      throw new ForbiddenException(
        'Only the assigned trainer or an administrator can submit this assessment',
      );
    }

    if (assessment.status === PracticalAssessmentStatus.SUBMITTED) {
      throw new ConflictException(
        'Submitted practical assessments cannot be modified',
      );
    }

    const activeSkills = assessment.checklist.items;
    if (activeSkills.length === 0) {
      throw new BadRequestException(
        'Competency checklist has no active criteria to evaluate',
      );
    }

    const skillById = new Map(activeSkills.map((s) => [s.id, s]));
    const evalBySkillId = new Map<string, CompetencyEvaluationItemDto>();

    for (const evaluation of dto.evaluations) {
      if (evalBySkillId.has(evaluation.skillId)) {
        throw new BadRequestException(
          `Duplicate evaluation for competency ${evaluation.skillId}`,
        );
      }
      if (!skillById.has(evaluation.skillId)) {
        throw new BadRequestException(
          `Competency ${evaluation.skillId} does not belong to the active checklist`,
        );
      }
      evalBySkillId.set(evaluation.skillId, evaluation);
    }

    const missingSkillIds = activeSkills
      .filter((s) => !evalBySkillId.has(s.id))
      .map((s) => s.id);
    if (missingSkillIds.length > 0) {
      throw new BadRequestException(
        `Missing evaluations for ${missingSkillIds.length} checklist competenc${missingSkillIds.length === 1 ? 'y' : 'ies'}`,
      );
    }

    let totalScore = 0;
    let maxScore = 0;
    let applicableCount = 0;

    const preparedScores: Array<{
      skillId: string;
      level: SkillProficiencyLevel | null;
      score: number | null;
      maxScore: number;
      isNotApplicable: boolean;
      comment: string | null;
    }> = [];

    for (const skill of activeSkills) {
      const evaluation = evalBySkillId.get(skill.id)!;
      const isNotApplicable = Boolean(evaluation.isNotApplicable);

      if (isNotApplicable) {
        preparedScores.push({
          skillId: skill.id,
          level: null,
          score: null,
          maxScore: skill.maxScore,
          isNotApplicable: true,
          comment: evaluation.comment?.trim() ?? null,
        });
        continue;
      }

      const resolved = this.resolveCompetencyScore(evaluation, skill.maxScore);
      applicableCount += 1;
      totalScore += resolved.score;
      maxScore += skill.maxScore;

      preparedScores.push({
        skillId: skill.id,
        level: resolved.level,
        score: resolved.score,
        maxScore: skill.maxScore,
        isNotApplicable: false,
        comment: evaluation.comment?.trim() ?? null,
      });
    }

    if (applicableCount === 0 || maxScore === 0) {
      throw new BadRequestException(
        'At least one applicable competency must be evaluated',
      );
    }

    const percentage = Math.round((totalScore / maxScore) * 10000) / 100;
    const passed = percentage >= assessment.passThreshold;
    const submittedAt = new Date();

    const referenceIds = await Promise.all(
      preparedScores.map(() =>
        generateReferenceId(
          this.prisma.client,
          'skillScore',
          SKILL_SCORE_REFERENCE_PREFIX,
        ),
      ),
    );

    return this.prisma.client.$transaction(async (tx) => {
      const updated = await tx.practicalAssessment.updateMany({
        where: {
          id: assessment.id,
          status: PracticalAssessmentStatus.DRAFT,
        },
        data: {
          status: PracticalAssessmentStatus.SUBMITTED,
          totalScore,
          maxScore,
          percentage,
          passed,
          trainerFeedback: dto.trainerFeedback?.trim() ?? null,
          submittedAt,
        },
      });

      if (updated.count === 0) {
        throw new ConflictException(
          'Submitted practical assessments cannot be modified',
        );
      }

      await tx.skillScore.deleteMany({
        where: { assessmentId: assessment.id },
      });

      await tx.skillScore.createMany({
        data: preparedScores.map((item, idx) => ({
          referenceId: referenceIds[idx],
          assessmentId: assessment.id,
          sessionId: assessment.sessionId,
          traineeProfileId: assessment.traineeProfileId,
          skillId: item.skillId,
          level: item.level,
          score: item.score,
          maxScore: item.maxScore,
          isNotApplicable: item.isNotApplicable,
          comment: item.comment,
          scoredById: actorUserId,
          scoredAt: submittedAt,
        })),
      });

      return tx.practicalAssessment.findUniqueOrThrow({
        where: { id: assessment.id },
        include: assessmentDetailInclude,
      });
    });
  }

  async getById(actorUserId: string, assessmentId: string, isAdmin: boolean) {
    const assessment = await this.prisma.client.practicalAssessment.findUnique({
      where: { id: assessmentId },
      include: assessmentDetailInclude,
    });

    if (!assessment) {
      throw new NotFoundException('Practical assessment not found');
    }

    const isOwnerTrainee = assessment.traineeProfile.userId === actorUserId;
    const isAssignedTrainer = assessment.trainerUserId === actorUserId;

    if (!isAdmin && !isOwnerTrainee && !isAssignedTrainer) {
      throw new ForbiddenException(
        'Not authorized to access this practical assessment',
      );
    }

    if (
      isOwnerTrainee &&
      !isAdmin &&
      !isAssignedTrainer &&
      assessment.status !== PracticalAssessmentStatus.SUBMITTED
    ) {
      throw new ForbiddenException(
        'Trainees cannot view unsubmitted practical assessments',
      );
    }

    return assessment;
  }

  async getResult(actorUserId: string, assessmentId: string, isAdmin: boolean) {
    const assessment = await this.getById(actorUserId, assessmentId, isAdmin);
    if (assessment.status !== PracticalAssessmentStatus.SUBMITTED) {
      throw new BadRequestException(
        'Practical assessment has not been submitted yet',
      );
    }
    return assessment;
  }

  async getMyHistory(
    actorUserId: string,
    query: ListPracticalAssessmentsQueryDto,
  ) {
    const trainee = await this.prisma.client.traineeProfile.findFirst({
      where: { userId: actorUserId, deletedAt: null },
      select: { id: true },
    });
    if (!trainee) {
      throw new NotFoundException('Trainee profile not found');
    }

    const limit = Math.min(query.limit ?? 20, 100);
    const offset = query.offset ?? 0;

    const where: Prisma.PracticalAssessmentWhereInput = {
      traineeProfileId: trainee.id,
      status: PracticalAssessmentStatus.SUBMITTED,
      ...(query.licenseClass ? { licenseClass: query.licenseClass } : {}),
    };

    const [data, total] = await this.prisma.client.$transaction([
      this.prisma.client.practicalAssessment.findMany({
        where,
        include: assessmentSummaryInclude,
        orderBy: [{ submittedAt: 'desc' }, { createdAt: 'desc' }],
        take: limit,
        skip: offset,
      }),
      this.prisma.client.practicalAssessment.count({ where }),
    ]);

    return { data, total, limit, offset };
  }

  async getTraineeHistory(
    actorUserId: string,
    traineeProfileId: string,
    query: ListPracticalAssessmentsQueryDto,
    isAdmin: boolean,
  ) {
    const trainee = await this.prisma.client.traineeProfile.findFirst({
      where: { id: traineeProfileId, deletedAt: null },
      select: { id: true, userId: true },
    });
    if (!trainee) {
      throw new NotFoundException('Trainee profile not found');
    }

    const isOwnerTrainee = trainee.userId === actorUserId;
    if (!isAdmin && !isOwnerTrainee) {
      const assignedSession =
        await this.prisma.client.trainingSession.findFirst({
          where: {
            trainerUserId: actorUserId,
            traineeUserId: trainee.userId,
          },
          select: { id: true },
        });
      if (!assignedSession) {
        throw new ForbiddenException(
          'Not authorized to access practical assessments for this trainee',
        );
      }
    }

    const limit = Math.min(query.limit ?? 20, 100);
    const offset = query.offset ?? 0;

    const where: Prisma.PracticalAssessmentWhereInput = {
      traineeProfileId,
      ...(!isAdmin && isOwnerTrainee
        ? { status: PracticalAssessmentStatus.SUBMITTED }
        : query.status
          ? { status: query.status }
          : {}),
      ...(!isAdmin && !isOwnerTrainee ? { trainerUserId: actorUserId } : {}),
      ...(query.licenseClass ? { licenseClass: query.licenseClass } : {}),
    };

    const [data, total] = await this.prisma.client.$transaction([
      this.prisma.client.practicalAssessment.findMany({
        where,
        include: assessmentSummaryInclude,
        orderBy: [{ submittedAt: 'desc' }, { createdAt: 'desc' }],
        take: limit,
        skip: offset,
      }),
      this.prisma.client.practicalAssessment.count({ where }),
    ]);

    return { data, total, limit, offset };
  }

  private async assertTraineeMatchesLicenseClass(
    traineeProfileId: string,
    checklistLicenseClass: string,
    bookingEnrollment: {
      id: string;
      licenseClass: string;
      status: EnrollmentStatus;
    } | null,
  ) {
    if (bookingEnrollment) {
      if (
        bookingEnrollment.status === EnrollmentStatus.CANCELLED ||
        bookingEnrollment.status === EnrollmentStatus.SUSPENDED
      ) {
        throw new BadRequestException(
          'Session booking enrollment is not active',
        );
      }
      if (bookingEnrollment.licenseClass !== checklistLicenseClass) {
        throw new BadRequestException(
          `Checklist license class ${checklistLicenseClass} does not match trainee enrollment license class ${bookingEnrollment.licenseClass}`,
        );
      }
      return;
    }

    const enrollment = await this.prisma.client.enrollment.findFirst({
      where: {
        traineeProfileId,
        licenseClass:
          checklistLicenseClass as Prisma.EnumLicenseClassFilter['equals'],
        deletedAt: null,
        status: {
          notIn: [EnrollmentStatus.CANCELLED, EnrollmentStatus.SUSPENDED],
        },
      },
      select: { id: true },
    });

    if (!enrollment) {
      throw new BadRequestException(
        `Trainee does not have an eligible enrollment for license class ${checklistLicenseClass}`,
      );
    }
  }

  private resolveCompetencyScore(
    evaluation: CompetencyEvaluationItemDto,
    maxScore: number,
  ): { score: number; level: SkillProficiencyLevel } {
    if (evaluation.score === undefined && evaluation.level === undefined) {
      throw new BadRequestException(
        `Competency ${evaluation.skillId} requires a score or proficiency level`,
      );
    }

    let score: number;
    if (evaluation.score !== undefined) {
      if (
        !Number.isInteger(evaluation.score) ||
        evaluation.score < 0 ||
        evaluation.score > maxScore
      ) {
        throw new BadRequestException(
          `Score for competency ${evaluation.skillId} must be an integer between 0 and ${maxScore}`,
        );
      }
      score = evaluation.score;
    } else {
      const base = LEVEL_TO_BASE_SCORE[evaluation.level!];
      score = maxScore === 4 ? base : Math.round((base / 4) * maxScore);
    }

    const level =
      evaluation.level ?? this.deriveLevelFromScore(score, maxScore);
    return { score, level };
  }

  private deriveLevelFromScore(
    score: number,
    maxScore: number,
  ): SkillProficiencyLevel {
    const ratio = maxScore > 0 ? score / maxScore : 0;
    if (ratio <= 0.25) return SkillProficiencyLevel.NOT_YET;
    if (ratio <= 0.5) return SkillProficiencyLevel.DEVELOPING;
    if (ratio <= 0.75) return SkillProficiencyLevel.COMPETENT;
    return SkillProficiencyLevel.INDEPENDENT;
  }
}
