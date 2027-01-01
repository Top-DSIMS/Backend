import {
  BadGatewayException,
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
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
import { MailerService } from '../mailer/mailer.service';
import { toCsv, toExcelXml, toPdf } from '../reports/report-export.util';
import { OpsNotifyService } from '../operations/ops-notify.service';

@Injectable()
export class TransportAuthorityService {
  private readonly logger = new Logger(TransportAuthorityService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly repo: TransportAuthorityRepository,
    private readonly mailer?: MailerService,
    private readonly notify?: OpsNotifyService,
  ) {}

  private mapStudentRow(e: {
    id: string;
    referenceId: string;
    traineeProfileId: string;
    licenseClass: unknown;
    licenseCategory: unknown;
    status: unknown;
    branchId: string | null;
    branch: unknown;
    traineeProfile: {
      nationalId: string | null;
      dateOfBirth: Date | null;
      user: {
        firstName: string | null;
        lastName: string | null;
        email: string;
        phoneNumber: string | null;
      };
    };
    theoryCompletedAt: Date | null;
    updatedAt: Date;
    nationalExamResult: unknown;
    nationalExamAt: Date | null;
    nationalExamScore: unknown;
    statusHistory?: Array<{ createdAt: Date }>;
  }) {
    return {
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
      nationalId: e.traineeProfile.nationalId,
      dateOfBirth: e.traineeProfile.dateOfBirth,
      trainingCompletedAt:
        e.statusHistory?.[0]?.createdAt ?? e.theoryCompletedAt ?? e.updatedAt,
      nationalExamResult: e.nationalExamResult,
      nationalExamAt: e.nationalExamAt,
      nationalExamScore: e.nationalExamScore,
    };
  }

  async listRegisteredStudents(branchId?: string) {
    const enrollments = await this.repo.findRegisteredStudents(branchId);
    return enrollments.map((e) => this.mapStudentRow(e));
  }

  async listQualifiedStudents(branchId?: string) {
    const enrollments = await this.repo.findQualifiedStudents(branchId);
    return enrollments.map((e) => this.mapStudentRow(e));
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
    const enrollmentIds = [...new Set(dto.enrollmentIds ?? [])];
    if (enrollmentIds.length) {
      const enrollments = await this.prisma.client.enrollment.findMany({
        where: {
          id: { in: enrollmentIds },
          deletedAt: null,
          status: 'ELIGIBLE_FOR_NATIONAL_EXAM',
        },
        include: {
          traineeProfile: { include: { user: true } },
          statusHistory: {
            where: { toStatus: 'TRAINING_COMPLETED' },
            orderBy: { createdAt: 'desc' },
            take: 1,
          },
        },
      });
      if (enrollments.length !== enrollmentIds.length) {
        throw new BadRequestException(
          'Only students eligible for the national examination can be submitted',
        );
      }
      for (const e of enrollments) {
        const user = e.traineeProfile.user;
        students.push({
          enrollmentId: e.id,
          traineeProfileId: e.traineeProfileId,
          fullName: `${user.firstName} ${user.lastName}`.trim() || 'Unknown',
          registrationNumber: e.referenceId,
          licenseClass: e.licenseClass,
          licenseCategory: e.licenseCategory,
          nationalId: e.traineeProfile.nationalId,
          dateOfBirth: e.traineeProfile.dateOfBirth,
          phoneNumber: user.phoneNumber,
          email: user.email,
          trainingCompletedAt:
            e.statusHistory?.[0]?.createdAt ??
            e.theoryCompletedAt ??
            e.updatedAt,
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
    const updated = await this.repo.updateStudent(studentId, data);
    if (student.enrollmentId && dto.examResult) {
      await this.prisma.client.enrollment.update({
        where: { id: student.enrollmentId },
        data: {
          nationalExamResult: dto.examResult,
          nationalExamAt: dto.examDate ? new Date(dto.examDate) : new Date(),
          nationalExamScore: dto.examScore,
        },
      });
      const enrollment = await this.prisma.client.enrollment.findUnique({
        where: { id: student.enrollmentId },
        include: { traineeProfile: { select: { userId: true } } },
      });
      if (enrollment) {
        await this.notify?.notifyUser(
          enrollment.traineeProfile.userId,
          'National examination result recorded',
          `Your national examination result is ${dto.examResult}.`,
          'ENROLLMENT',
          enrollment.id,
        );
      }
    }
    return updated;
  }

  async exportRegisteredStudents(branchId?: string, format = 'CSV') {
    const students = await this.listRegisteredStudents(branchId);
    const normalized = format.toUpperCase();
    if (normalized === 'PDF') {
      return {
        fileName: 'registered-students.pdf',
        contentType: 'application/pdf',
        body: await toPdf('Registered students', students),
      };
    }
    if (normalized === 'EXCEL') {
      return {
        fileName: 'registered-students.xls',
        contentType: 'application/vnd.ms-excel',
        body: Buffer.from(toExcelXml(students), 'utf8'),
      };
    }
    return {
      fileName: 'registered-students.csv',
      contentType: 'text/csv',
      body: Buffer.from(toCsv(students), 'utf8'),
    };
  }

  async exportQualifiedStudentsCsv(branchId?: string) {
    return this.exportQualifiedStudents(branchId, 'CSV');
  }

  async exportQualifiedStudents(branchId?: string, format = 'CSV') {
    const students = await this.listQualifiedStudents(branchId);
    const normalized = format.toUpperCase();
    if (normalized === 'PDF') {
      return {
        fileName: 'qualified-students.pdf',
        contentType: 'application/pdf',
        body: await toPdf('Qualified students', students),
      };
    }
    if (normalized === 'EXCEL') {
      return {
        fileName: 'qualified-students.xls',
        contentType: 'application/vnd.ms-excel',
        body: Buffer.from(toExcelXml(students), 'utf8'),
      };
    }
    return {
      fileName: 'qualified-students.csv',
      contentType: 'text/csv',
      body: Buffer.from(toCsv(students), 'utf8'),
    };
  }

  async emailSubmission(id: string) {
    const submission = await this.findSubmissionById(id);
    if (!submission.authorityEmail) {
      throw new BadRequestException(
        'Submission does not have a transport authority email address',
      );
    }
    if (!submission.students.length) {
      throw new BadRequestException('Submission has no students to send');
    }
    if (!this.mailer?.isConfigured()) {
      throw new ServiceUnavailableException(
        'Email delivery is not configured. The submission was not sent.',
      );
    }

    const exported = await this.exportSubmission(id);
    const attemptedAt = new Date();
    try {
      await this.mailer.send({
        to: submission.authorityEmail,
        subject: `Qualified driving students ${submission.referenceId}`,
        text: `Please find the qualified student list for ${submission.referenceId}.`,
        html: `<p>Qualified student submission <strong>${submission.referenceId}</strong> is attached.</p>`,
        attachments: [
          {
            filename: `${submission.referenceId}.csv`,
            content: toCsv(exported.students),
            contentType: 'text/csv',
          },
        ],
      });
    } catch (error) {
      this.logger.error(
        `Submission ${submission.referenceId} email failed: ${
          error instanceof Error ? error.message : 'unknown error'
        }`,
      );
      await this.repo.updateSubmission(id, {
        emailStatus: 'FAILED',
        emailLastAttemptAt: attemptedAt,
        emailError: 'The mail provider did not accept the message',
      });
      throw new BadGatewayException(
        'The email could not be delivered to the mail provider. The submission was not sent.',
      );
    }

    // A resend must not pull a submission the authority already answered back
    // to SUBMITTED.
    const firstSend = submission.status === 'DRAFT';
    const updated = await this.repo.updateSubmission(id, {
      ...(firstSend
        ? { status: 'SUBMITTED', submissionDate: attemptedAt }
        : {}),
      emailStatus: 'SENT',
      emailedAt: attemptedAt,
      emailLastAttemptAt: attemptedAt,
      emailError: null,
    });
    const recipients = (await this.notify?.registrarAndManagementIds()) ?? [];
    await this.notify?.notifyMany(
      recipients,
      'Transport authority submission sent',
      `Submission ${submission.referenceId} was emailed to ${submission.authorityEmail}.`,
      'ENROLLMENT',
      submission.id,
    );
    return updated;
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

  async exportSubmissionCsv(id: string) {
    const exported = await this.exportSubmission(id);
    return {
      fileName: `${exported.submission.referenceId}.csv`,
      contentType: 'text/csv',
      body: Buffer.from(toCsv(exported.students), 'utf8'),
    };
  }
}
