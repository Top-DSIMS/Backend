import { Injectable, NotFoundException } from '@nestjs/common';
import type {
  Prisma,
  TransportAuthoritySubmissionStatus,
} from '../../../prisma/generated/client';
import { PrismaService } from '../../prisma/prisma.service';
import { generateReferenceId } from '../../utils/reference-id';
import { TransportAuthorityRepository } from './transport-authority.repository';
import { CreateTransportAuthoritySubmissionDto } from './dto/create-transport-authority-submission.dto';
import { UpdateTransportAuthoritySubmissionDto } from './dto/update-transport-authority-submission.dto';
import { UpdateSubmissionStudentDto } from './dto/update-submission-student.dto';

@Injectable()
export class TransportAuthorityService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly repo: TransportAuthorityRepository,
  ) {}

  async listQualifiedStudents(branchId?: string) {
    const enrollments = await this.repo.findQualifiedStudents(branchId);
    return enrollments.map((e) => ({
      enrollmentId: e.id,
      referenceId: e.referenceId,
      traineeProfileId: e.traineeProfileId,
      studentName:
        `${e.traineeProfile.user.firstName} ${e.traineeProfile.user.lastName}`.trim(),
      email: e.traineeProfile.user.email,
      phoneNumber: e.traineeProfile.user.phoneNumber,
      licenseClass: e.licenseClass,
      licenseCategory: e.licenseCategory,
      status: e.status,
      branchId: e.branchId,
      branch: e.branch,
      trainingCompletedAt: e.theoryCompletedAt,
    }));
  }

  async createSubmission(
    dto: CreateTransportAuthoritySubmissionDto,
    userId?: string,
  ) {
    const referenceId = await generateReferenceId(
      this.prisma.client,
      'transportAuthoritySubmission',
      'TAS',
    );

    const students: Prisma.TransportAuthoritySubmissionStudentUncheckedCreateWithoutSubmissionInput[] =
      [];
    if (dto.enrollmentIds?.length) {
      const enrollments = await this.prisma.client.enrollment.findMany({
        where: { id: { in: dto.enrollmentIds } },
        include: { traineeProfile: { include: { user: true } } },
      });
      for (const e of enrollments) {
        const user = e.traineeProfile.user;
        students.push({
          enrollmentId: e.id,
          traineeProfileId: e.traineeProfileId,
          fullName:
            `${user.firstName} ${user.lastName}`.trim() || 'Unknown',
          registrationNumber: e.referenceId,
          licenseClass: e.licenseClass,
          licenseCategory: e.licenseCategory,
          nationalId: e.traineeProfile.nationalId,
          dateOfBirth: e.traineeProfile.dateOfBirth,
          phoneNumber: user.phoneNumber,
          email: user.email,
          trainingCompletedAt: e.theoryCompletedAt,
        });
      }
    }

    return this.repo.createSubmission({
      referenceId,
      branchId: dto.branchId ?? null,
      submittedById: userId ?? null,
      authorityName: dto.authorityName ?? null,
      authorityEmail: dto.authorityEmail ?? null,
      notes: dto.notes ?? null,
      status: 'DRAFT',
      students: students.length ? { create: students } : undefined,
    });
  }

  async findSubmissionById(id: string) {
    const submission = await this.repo.findSubmissionById(id);
    if (!submission) throw new NotFoundException(`Submission ${id} not found`);
    return submission;
  }

  async findSubmissions(filters: {
    limit: number;
    offset: number;
    status?: TransportAuthoritySubmissionStatus;
    branchId?: string;
  }) {
    const { data, total } = await this.repo.findSubmissions(filters);
    return {
      data,
      total,
      limit: filters.limit,
      offset: filters.offset,
      page: Math.floor(filters.offset / filters.limit) + 1,
    };
  }

  async updateSubmission(
    id: string,
    dto: UpdateTransportAuthoritySubmissionDto,
  ) {
    const existing = await this.repo.findSubmissionById(id);
    if (!existing) throw new NotFoundException(`Submission ${id} not found`);

    const data: Prisma.TransportAuthoritySubmissionUncheckedUpdateInput = {
      status: dto.status,
      authorityName: dto.authorityName,
      authorityEmail: dto.authorityEmail,
      notes: dto.notes,
    };
    return this.repo.updateSubmission(id, data);
  }

  async deleteSubmission(id: string) {
    const existing = await this.repo.findSubmissionById(id);
    if (!existing) throw new NotFoundException(`Submission ${id} not found`);
    return this.repo.deleteSubmission(id);
  }

  async updateStudent(
    id: string,
    studentId: string,
    dto: UpdateSubmissionStudentDto,
  ) {
    const student = await this.repo.findStudentById(studentId);
    if (!student || student.submissionId !== id) {
      throw new NotFoundException(
        `Submission student ${studentId} not found in submission ${id}`,
      );
    }

    const data: Prisma.TransportAuthoritySubmissionStudentUncheckedUpdateInput =
      {
        examResult: dto.examResult,
        examScore: dto.examScore,
        examDate: dto.examDate ? new Date(dto.examDate) : undefined,
        notes: dto.notes,
      };
    return this.repo.updateStudent(studentId, data);
  }

  async exportSubmission(id: string) {
    const submission = await this.findSubmissionById(id);
    return {
      submission: {
        referenceId: submission.referenceId,
        submissionDate: submission.submissionDate,
        status: submission.status,
        authorityName: submission.authorityName,
        authorityEmail: submission.authorityEmail,
      },
      students: submission.students.map((s) => ({
        fullName: s.fullName,
        registrationNumber: s.registrationNumber,
        licenseClass: s.licenseClass,
        nationalId: s.nationalId,
        dateOfBirth: s.dateOfBirth,
        phoneNumber: s.phoneNumber,
        email: s.email,
        trainingCompletedAt: s.trainingCompletedAt,
        examDate: s.examDate,
        examResult: s.examResult,
        examScore: s.examScore,
      })),
    };
  }
}
