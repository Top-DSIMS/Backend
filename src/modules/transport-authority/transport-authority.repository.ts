import { Injectable } from '@nestjs/common';
import type {
  Prisma,
  TransportAuthoritySubmissionStatus,
} from '../../../prisma/generated/client';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class TransportAuthorityRepository {
  constructor(private readonly prisma: PrismaService) {}

  createSubmission(
    data: Prisma.TransportAuthoritySubmissionUncheckedCreateInput,
  ) {
    return this.prisma.client.transportAuthoritySubmission.create({
      data,
      include: { students: true },
    });
  }

  findSubmissionById(id: string) {
    return this.prisma.client.transportAuthoritySubmission.findUnique({
      where: { id },
      include: {
        students: true,
        branch: true,
        submittedBy: {
          select: { id: true, firstName: true, lastName: true, email: true },
        },
      },
    });
  }

  async findSubmissions(filters: {
    limit: number;
    offset: number;
    status?: TransportAuthoritySubmissionStatus;
    branchId?: string;
  }) {
    const where: Prisma.TransportAuthoritySubmissionWhereInput = {};
    if (filters.status) where.status = filters.status;
    if (filters.branchId) where.branchId = filters.branchId;

    const [data, total] = await Promise.all([
      this.prisma.client.transportAuthoritySubmission.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        take: filters.limit,
        skip: filters.offset,
        include: {
          students: true,
          branch: { select: { id: true, name: true, code: true } },
        },
      }),
      this.prisma.client.transportAuthoritySubmission.count({ where }),
    ]);
    return { data, total };
  }

  updateSubmission(
    id: string,
    data: Prisma.TransportAuthoritySubmissionUncheckedUpdateInput,
  ) {
    return this.prisma.client.transportAuthoritySubmission.update({
      where: { id },
      data,
      include: { students: true },
    });
  }

  deleteSubmission(id: string) {
    return this.prisma.client.transportAuthoritySubmission.delete({
      where: { id },
    });
  }

  findStudentById(id: string) {
    return this.prisma.client.transportAuthoritySubmissionStudent.findUnique({
      where: { id },
    });
  }

  updateStudent(
    id: string,
    data: Prisma.TransportAuthoritySubmissionStudentUncheckedUpdateInput,
  ) {
    return this.prisma.client.transportAuthoritySubmissionStudent.update({
      where: { id },
      data,
    });
  }

  findQualifiedStudents(branchId?: string) {
    const where: Prisma.EnrollmentWhereInput = {
      deletedAt: null,
      status: 'ELIGIBLE_FOR_NATIONAL_EXAM',
    };
    if (branchId) where.branchId = branchId;

    return this.prisma.client.enrollment.findMany({
      where,
      include: {
        traineeProfile: {
          include: {
            user: {
              select: {
                id: true,
                firstName: true,
                lastName: true,
                email: true,
                phoneNumber: true,
              },
            },
          },
        },
        branch: { select: { id: true, name: true, code: true } },
        statusHistory: {
          where: { toStatus: 'TRAINING_COMPLETED' },
          orderBy: { createdAt: 'desc' },
          take: 1,
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  findRegisteredStudents(branchId?: string) {
    const where: Prisma.EnrollmentWhereInput = {
      deletedAt: null,
      status: {
        in: [
          'REGISTERED',
          'WAITING_FOR_CLASS',
          'ENROLLED',
          'IN_TRAINING',
          'TRAINING_COMPLETED',
          'ELIGIBLE_FOR_NATIONAL_EXAM',
        ],
      },
    };
    if (branchId) where.branchId = branchId;

    return this.prisma.client.enrollment.findMany({
      where,
      include: {
        traineeProfile: {
          include: {
            user: {
              select: {
                id: true,
                firstName: true,
                lastName: true,
                email: true,
                phoneNumber: true,
              },
            },
          },
        },
        branch: { select: { id: true, name: true, code: true } },
        statusHistory: {
          where: { toStatus: 'TRAINING_COMPLETED' },
          orderBy: { createdAt: 'desc' },
          take: 1,
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  }
}
