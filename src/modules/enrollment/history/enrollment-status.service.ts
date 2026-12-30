import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { EnrollmentStatus } from '../../../../prisma/generated/client';
import { PrismaService } from '../../../prisma/prisma.service';
import { EnrollmentActivationService } from '../shared/enrollment-activation.service';
import { REGISTRAR_STATUS_TRANSITIONS } from '../shared/enrollment.constants';
import { EnrollmentRepository } from '../shared/enrollment.repository';
import { PatchEnrollmentStatusDto } from './dto/patch-enrollment-status.dto';
import { OpsNotifyService } from '../../operations/ops-notify.service';

@Injectable()
export class EnrollmentStatusService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly enrollments: EnrollmentRepository,
    private readonly activation: EnrollmentActivationService,
    private readonly notify?: OpsNotifyService,
  ) {}

  async history(actorUserId: string, enrollmentId: string, canManage: boolean) {
    const enrollment = await this.enrollments.findEnrollmentById(enrollmentId);
    if (!enrollment) throw new NotFoundException('Enrollment not found');
    if (!canManage && enrollment.traineeProfile.userId !== actorUserId) {
      throw new ForbiddenException(
        'Not allowed to view this enrollment history',
      );
    }
    const [statuses, documents, invoices] = await Promise.all([
      this.prisma.client.enrollmentStatusHistory.findMany({
        where: { enrollmentId },
        orderBy: { createdAt: 'asc' },
      }),
      this.prisma.client.enrollmentDocument.findMany({
        where: { enrollmentId },
        orderBy: { createdAt: 'asc' },
      }),
      this.prisma.client.invoice.findMany({
        where: {
          relatedEntityType: 'Enrollment',
          relatedEntityId: enrollmentId,
        },
        include: { transactions: true },
        orderBy: { createdAt: 'asc' },
      }),
    ]);
    return {
      enrollment: {
        id: enrollment.id,
        referenceId: enrollment.referenceId,
        status: enrollment.status,
        registrationChannel: enrollment.registrationChannel,
        paymentOption: enrollment.paymentOption,
        lockedPrice: enrollment.lockedPrice,
      },
      statuses,
      documents,
      invoices,
    };
  }

  async patchStatus(
    actorUserId: string,
    enrollmentId: string,
    dto: PatchEnrollmentStatusDto,
  ) {
    const enrollment = await this.enrollments.findEnrollmentById(enrollmentId);
    if (!enrollment) throw new NotFoundException('Enrollment not found');

    const allowed = REGISTRAR_STATUS_TRANSITIONS[enrollment.status] ?? [];
    if (!allowed.includes(dto.status)) {
      throw new BadRequestException(
        `Cannot change status from ${enrollment.status} to ${dto.status}`,
      );
    }

    if (
      dto.status === EnrollmentStatus.TRAINING_COMPLETED ||
      dto.status === EnrollmentStatus.ELIGIBLE_FOR_NATIONAL_EXAM
    ) {
      const eligibility =
        await this.evaluateNationalExamEligibility(enrollmentId);
      if (dto.status === EnrollmentStatus.TRAINING_COMPLETED) {
        if (eligibility.missing.length) {
          throw new BadRequestException(
            `Training cannot be completed until: ${eligibility.missing.join(', ')}`,
          );
        }
      } else if (!eligibility.eligible) {
        throw new BadRequestException(
          `Student is not eligible for the national examination: ${eligibility.missing.join(', ')}`,
        );
      }
    }

    const updated = await this.prisma.client.enrollment.update({
      where: { id: enrollmentId },
      data: { status: dto.status },
    });
    await this.enrollments.recordStatusChange({
      enrollmentId,
      fromStatus: enrollment.status,
      toStatus: dto.status,
      actorUserId,
      reason: dto.reason,
    });
    await this.notify?.notifyUser(
      enrollment.traineeProfile.userId,
      'Enrollment status updated',
      `Your enrollment ${enrollment.referenceId} is now ${dto.status.replaceAll('_', ' ').toLowerCase()}.`,
      'ENROLLMENT',
      enrollmentId,
      actorUserId,
    );
    return updated;
  }

  async evaluateNationalExamEligibility(
    enrollmentId: string,
    actorUserId?: string,
    canManage = true,
  ) {
    const enrollment = await this.prisma.client.enrollment.findFirst({
      where: { id: enrollmentId, deletedAt: null },
      include: {
        package: true,
        traineeProfile: true,
      },
    });
    if (!enrollment) throw new NotFoundException('Enrollment not found');
    if (
      !canManage &&
      actorUserId &&
      enrollment.traineeProfile.userId !== actorUserId
    ) {
      throw new ForbiddenException(
        'Not allowed to view this enrollment eligibility',
      );
    }

    const missing: string[] = [];
    if (!enrollment.theoryCompletedAt) missing.push('theory_completed');
    const fullyPaid = await this.activation.isFullyPaid(enrollmentId);
    if (!fullyPaid) missing.push('fully_paid');

    const requiredPractical = enrollment.package.practicalLessonCount ?? 0;
    if (requiredPractical > 0) {
      const completedSessions = await this.prisma.client.trainingSession.count({
        where: {
          traineeUserId: enrollment.traineeProfile.userId,
          status: 'COMPLETED',
        },
      });
      if (completedSessions < requiredPractical) {
        missing.push('practical_sessions_completed');
      }
    }

    const passedMock = await this.prisma.client.examAttempt.findFirst({
      where: {
        traineeProfileId: enrollment.traineeProfileId,
        status: 'SCORED',
        passed: true,
      },
      select: { id: true, score: true },
    });

    return {
      enrollmentId,
      status: enrollment.status,
      eligible: missing.length === 0,
      missing,
      mockExamPassed: Boolean(passedMock),
      mockExamScore: passedMock?.score ?? null,
    };
  }
}
