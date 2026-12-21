import { Injectable } from '@nestjs/common';
import {
  EnrollmentStatus,
  Prisma,
  RegistrationChannel,
} from '../../../../prisma/generated/client';
import { PrismaService } from '../../../prisma/prisma.service';
import { rollupRequiredDocumentsStatus } from './enrollment.rules';

const enrollmentInclude = {
  package: true,
  branch: true,
  documents: true,
  classMembership: { include: { trainingClass: true } },
  traineeProfile: {
    include: {
      user: {
        select: {
          id: true,
          email: true,
          name: true,
          phoneNumber: true,
          firstName: true,
          lastName: true,
        },
      },
    },
  },
} satisfies Prisma.EnrollmentInclude;

@Injectable()
export class EnrollmentRepository {
  constructor(private readonly prisma: PrismaService) {}

  get client() {
    return this.prisma.client;
  }

  findEnrollmentById(id: string) {
    return this.prisma.client.enrollment.findFirst({
      where: { id, deletedAt: null },
      include: enrollmentInclude,
    });
  }

  findEnrollments(params: {
    traineeProfileId?: string;
    branchId?: string;
    status?: EnrollmentStatus;
    channel?: RegistrationChannel;
    limit: number;
    offset: number;
  }) {
    const where: Prisma.EnrollmentWhereInput = {
      deletedAt: null,
      ...(params.traineeProfileId
        ? { traineeProfileId: params.traineeProfileId }
        : {}),
      ...(params.branchId ? { branchId: params.branchId } : {}),
      ...(params.status ? { status: params.status } : {}),
      ...(params.channel ? { registrationChannel: params.channel } : {}),
    };
    return this.prisma.client.$transaction([
      this.prisma.client.enrollment.findMany({
        where,
        include: enrollmentInclude,
        orderBy: { createdAt: 'desc' },
        take: params.limit,
        skip: params.offset,
      }),
      this.prisma.client.enrollment.count({ where }),
    ]);
  }

  async rollupDocumentsStatus(enrollmentId: string) {
    const docs = await this.prisma.client.enrollmentDocument.findMany({
      where: { enrollmentId },
    });
    return rollupRequiredDocumentsStatus(docs);
  }

  async recordStatusChange(params: {
    enrollmentId: string;
    fromStatus: EnrollmentStatus | null;
    toStatus: EnrollmentStatus;
    actorUserId?: string | null;
    reason?: string;
  }) {
    return this.prisma.client.enrollmentStatusHistory.create({
      data: {
        enrollmentId: params.enrollmentId,
        fromStatus: params.fromStatus ?? undefined,
        toStatus: params.toStatus,
        actorUserId: params.actorUserId ?? undefined,
        reason: params.reason,
      },
    });
  }
}
