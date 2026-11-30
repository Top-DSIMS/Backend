import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  DocumentVerificationStatus,
  EnrollmentStatus,
  InvoiceStatus,
} from '../../../../prisma/generated/client';
import { PrismaService } from '../../../prisma/prisma.service';
import {
  DEFAULT_DEPOSIT_FRACTION,
  ENROLLMENT_RELATED_ENTITY,
} from './enrollment.constants';
import { EnrollmentRepository } from './enrollment.repository';

@Injectable()
export class EnrollmentActivationService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly enrollments: EnrollmentRepository,
  ) {}

  async getPaidDepositAmount(enrollmentId: string): Promise<number> {
    const invoices = await this.prisma.client.invoice.findMany({
      where: {
        relatedEntityType: ENROLLMENT_RELATED_ENTITY,
        relatedEntityId: enrollmentId,
        status: {
          in: [InvoiceStatus.PAID, InvoiceStatus.PARTIALLY_PAID],
        },
      },
    });
    return invoices.reduce((sum, inv) => sum + Number(inv.amountPaid), 0);
  }

  async requiredDepositAmount(enrollmentId: string): Promise<number> {
    const enrollment = await this.enrollments.findEnrollmentById(enrollmentId);
    if (!enrollment) throw new NotFoundException('Enrollment not found');
    return Number(enrollment.package.basePrice) * DEFAULT_DEPOSIT_FRACTION;
  }

  async tryActivate(enrollmentId: string) {
    const enrollment = await this.enrollments.findEnrollmentById(enrollmentId);
    if (!enrollment) throw new NotFoundException('Enrollment not found');
    if (enrollment.status === EnrollmentStatus.ACTIVE) {
      return enrollment;
    }
    if (enrollment.status !== EnrollmentStatus.PENDING) {
      throw new BadRequestException(
        `Cannot activate enrollment in status ${enrollment.status}`,
      );
    }
    if (enrollment.documentsStatus !== DocumentVerificationStatus.APPROVED) {
      throw new BadRequestException(
        'All enrollment documents must be approved before activation',
      );
    }

    const required = await this.requiredDepositAmount(enrollmentId);
    const paid = await this.getPaidDepositAmount(enrollmentId);
    if (paid + 1e-9 < required) {
      throw new BadRequestException(
        `Minimum deposit not met. Required ${required.toFixed(2)}, paid ${paid.toFixed(2)}`,
      );
    }

    return this.prisma.client.enrollment.update({
      where: { id: enrollmentId },
      data: {
        status: EnrollmentStatus.ACTIVE,
        activatedAt: new Date(),
      },
      include: {
        package: true,
        documents: true,
        traineeProfile: true,
      },
    });
  }
}
