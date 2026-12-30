import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  ContentPublishStatus,
  EnrollmentPaymentOption,
  EnrollmentStatus,
  LicenseClass,
} from '../../../../prisma/generated/client';
import { PrismaService } from '../../../prisma/prisma.service';
import { ProgressService } from '../../learning/progress/progress.service';
import { EnrollmentRepository } from '../shared/enrollment.repository';
import { EnrollmentPaymentService } from '../payments/enrollment-payment.service';
import { OpsNotifyService } from '../../operations/ops-notify.service';

const THEORY_ELIGIBLE_STATUSES: EnrollmentStatus[] = [
  EnrollmentStatus.ENROLLED,
  EnrollmentStatus.IN_TRAINING,
];

@Injectable()
export class EnrollmentTheoryService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly enrollments: EnrollmentRepository,
    private readonly progress: ProgressService,
    private readonly payments?: EnrollmentPaymentService,
    private readonly notify?: OpsNotifyService,
  ) {}

  async markTheoryComplete(
    actorUserId: string,
    enrollmentId: string,
    options?: { requireProgress?: boolean },
  ) {
    const enrollment = await this.enrollments.findEnrollmentById(enrollmentId);
    if (!enrollment) throw new NotFoundException('Enrollment not found');
    if (!THEORY_ELIGIBLE_STATUSES.includes(enrollment.status)) {
      throw new BadRequestException(
        'Theory can be completed only after the student is enrolled in a class',
      );
    }

    if (options?.requireProgress) {
      const complete = await this.isTheoryCourseComplete(
        enrollment.traineeProfile.userId,
        enrollment.licenseClass,
      );
      if (!complete) {
        throw new BadRequestException(
          'Published theory course for this category is not yet 100% complete',
        );
      }
    }

    if (enrollment.theoryCompletedAt) {
      return enrollment;
    }

    const updated = await this.prisma.client.enrollment.update({
      where: { id: enrollmentId },
      data: { theoryCompletedAt: new Date() },
    });
    await this.issueRemainingInstallment(actorUserId, enrollmentId);
    return updated;
  }

  async tryAutoCompleteForUser(userId: string) {
    const profile = await this.prisma.client.traineeProfile.findUnique({
      where: { userId },
    });
    if (!profile) return;

    const enrollments = await this.prisma.client.enrollment.findMany({
      where: {
        traineeProfileId: profile.id,
        deletedAt: null,
        theoryCompletedAt: null,
        status: { in: THEORY_ELIGIBLE_STATUSES },
      },
    });

    for (const enrollment of enrollments) {
      const complete = await this.isTheoryCourseComplete(
        userId,
        enrollment.licenseClass,
      );
      if (complete) {
        await this.prisma.client.enrollment.update({
          where: { id: enrollment.id },
          data: { theoryCompletedAt: new Date() },
        });
        await this.issueRemainingInstallment(userId, enrollment.id);
      }
    }
  }

  private async issueRemainingInstallment(
    actorUserId: string,
    enrollmentId: string,
  ) {
    const enrollment = await this.enrollments.findEnrollmentById(enrollmentId);
    if (
      !enrollment ||
      enrollment.paymentOption !== EnrollmentPaymentOption.INSTALLMENT
    ) {
      return;
    }
    try {
      const invoice = await this.payments?.createRemainingInvoice(
        actorUserId,
        enrollmentId,
        {},
        false,
      );
      await this.notify?.notifyUser(
        enrollment.traineeProfile.userId,
        'Remaining 50% payment due',
        `Theory is complete. Pay the remaining 50% for ${enrollment.referenceId}${
          invoice?.dueAt
            ? ` by ${invoice.dueAt.toISOString().slice(0, 10)}`
            : ''
        }.`,
        'PAYMENT',
        invoice?.id ?? enrollmentId,
        actorUserId,
      );
    } catch (error) {
      if (
        error instanceof Error &&
        /already fully paid|already exists/i.test(error.message)
      ) {
        return;
      }
      throw error;
    }
  }

  private async isTheoryCourseComplete(
    userId: string,
    licenseClass: LicenseClass,
  ): Promise<boolean> {
    const courses = await this.prisma.client.course.findMany({
      where: {
        deletedAt: null,
        status: ContentPublishStatus.PUBLISHED,
        licenseClass,
      },
      select: { id: true },
    });
    if (courses.length === 0) return false;

    for (const course of courses) {
      const summary = await this.progress.getCourseProgress(userId, course.id);
      if (summary.totalLessons > 0 && summary.completionPct >= 100) {
        return true;
      }
    }
    return false;
  }
}
