import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  EnrollmentStatus,
  LearningMaterialKind,
  LicenseCategory,
} from '../../../../prisma/generated/client';
import { PrismaService } from '../../../prisma/prisma.service';
import {
  TraineeLearningContext,
  canAccessIntroMaterials,
  canAccessMaterialKind,
  canAccessMockExams,
  canAccessOfficialTheory,
  categoriesMatch,
  materialVisibleForStatus,
} from './enrollment-access';

const ACTIVE_LEARNING_STATUSES: EnrollmentStatus[] = [
  EnrollmentStatus.REGISTERED,
  EnrollmentStatus.WAITING_FOR_CLASS,
  EnrollmentStatus.ENROLLED,
  EnrollmentStatus.IN_TRAINING,
  EnrollmentStatus.TRAINING_COMPLETED,
  EnrollmentStatus.ELIGIBLE_FOR_NATIONAL_EXAM,
];

@Injectable()
export class LearningAccessService {
  constructor(private readonly prisma: PrismaService) {}

  async requireTraineeLearningContext(
    userId: string,
  ): Promise<TraineeLearningContext> {
    const profile = await this.prisma.client.traineeProfile.findUnique({
      where: { userId },
      select: { id: true, userId: true },
    });
    if (!profile) {
      throw new NotFoundException('Trainee profile not found');
    }

    const enrollment = await this.prisma.client.enrollment.findFirst({
      where: {
        traineeProfileId: profile.id,
        deletedAt: null,
        status: { in: ACTIVE_LEARNING_STATUSES },
      },
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        status: true,
        licenseCategory: true,
        licenseClass: true,
      },
    });

    if (!enrollment) {
      throw new ForbiddenException(
        'No active enrollment found for learning access',
      );
    }

    return {
      traineeProfileId: profile.id,
      userId: profile.userId,
      status: enrollment.status,
      licenseCategory: enrollment.licenseCategory,
      licenseClass: enrollment.licenseClass,
      enrollmentId: enrollment.id,
    };
  }

  assertIntroAccess(ctx: TraineeLearningContext) {
    if (!canAccessIntroMaterials(ctx.status)) {
      throw new ForbiddenException(
        'Intro learning materials are not available for this enrollment status',
      );
    }
  }

  assertOfficialTheoryAccess(ctx: TraineeLearningContext) {
    if (!canAccessOfficialTheory(ctx.status)) {
      throw new ForbiddenException(
        'Official theory materials require an enrolled class status',
      );
    }
  }

  assertMockExamAccess(ctx: TraineeLearningContext) {
    if (!canAccessMockExams(ctx.status)) {
      throw new ForbiddenException(
        'Mock exams require an enrolled class status',
      );
    }
  }

  assertMaterialKindAccess(
    ctx: TraineeLearningContext,
    kind: LearningMaterialKind,
  ) {
    if (!canAccessMaterialKind(ctx.status, kind)) {
      throw new ForbiddenException(
        `Material kind ${kind} is not available for enrollment status ${ctx.status}`,
      );
    }
  }

  assertCategoryMatch(
    ctx: TraineeLearningContext,
    materialCategory: LicenseCategory | null | undefined,
    materialClass?: Parameters<typeof categoriesMatch>[2],
  ) {
    if (
      !categoriesMatch(ctx.licenseCategory, materialCategory, materialClass)
    ) {
      throw new ForbiddenException(
        'Learning material does not match your license category',
      );
    }
  }

  isResourceVisible(
    ctx: TraineeLearningContext,
    resource: {
      materialKind: LearningMaterialKind;
      availableFromStatus?: EnrollmentStatus | null;
      audienceStatuses?: EnrollmentStatus[] | null;
      licenseCategory?: LicenseCategory | null;
      licenseClass?: Parameters<typeof categoriesMatch>[2];
    },
  ): boolean {
    if (
      !categoriesMatch(
        ctx.licenseCategory,
        resource.licenseCategory,
        resource.licenseClass,
      )
    ) {
      return false;
    }
    return materialVisibleForStatus(ctx.status, resource);
  }
}
