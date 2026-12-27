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

@Injectable()
export class EnrollmentStatusService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly enrollments: EnrollmentRepository,
    private readonly activation: EnrollmentActivationService,
  ) {}

  async history(actorUserId: string, enrollmentId: string, canManage: boolean) {
    const enrollment = await this.enrollments.findEnrollmentById(enrollmentId);
    if (!enrollment) throw new NotFoundException('Enrollment not found');
    if (!canManage && enrollment.traineeProfile.userId !== actorUserId) {
      throw new ForbiddenException(
        'Not allowed to view this enrollment history',
      );
    }
    return this.prisma.client.enrollmentStatusHistory.findMany({
      where: { enrollmentId },
      orderBy: { createdAt: 'asc' },
    });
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

    if (dto.status === EnrollmentStatus.TRAINING_COMPLETED) {
      const fullyPaid = await this.activation.isFullyPaid(enrollmentId);
      if (!fullyPaid) {
        throw new BadRequestException(
          'Training cannot be completed until the enrollment is fully paid',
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
    return updated;
  }
}
