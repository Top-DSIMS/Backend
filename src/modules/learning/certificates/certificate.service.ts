import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { randomBytes } from 'crypto';
import * as QRCode from 'qrcode';
import {
  CertificateStatus,
  ContentPublishStatus,
  DsimsOperationalRole,
  EnrollmentStatus,
  ExamAttemptStatus,
  LicenseClass,
  PackageType,
  PracticalAssessmentStatus,
  Prisma,
} from '../../../../prisma/generated/client';
import { PrismaService } from '../../../prisma/prisma.service';
import { generateReferenceId } from '../../../utils/reference-id';
import { CERTIFICATE_REFERENCE_PREFIX } from '../shared/learning.constants';
import { IssueCertificateDto } from './dto/issue-certificate.dto';
import { ListCertificatesQueryDto } from './dto/list-certificates-query.dto';
import { RevokeCertificateDto } from './dto/revoke-certificate.dto';

const VERIFICATION_TOKEN_PATTERN = /^[A-Za-z0-9_-]{16,128}$/;

const certificateDetailInclude = {
  traineeProfile: {
    select: {
      id: true,
      referenceId: true,
      userId: true,
      user: {
        select: {
          name: true,
          firstName: true,
          lastName: true,
        },
      },
    },
  },
  branch: {
    select: {
      id: true,
      referenceId: true,
      name: true,
      code: true,
    },
  },
  course: {
    select: {
      id: true,
      referenceId: true,
      title: true,
      licenseClass: true,
    },
  },
  issuedBy: {
    select: {
      id: true,
      referenceId: true,
      name: true,
    },
  },
  revokedBy: {
    select: {
      id: true,
      referenceId: true,
      name: true,
    },
  },
  _count: {
    select: { verifications: true },
  },
} satisfies Prisma.CertificateInclude;

@Injectable()
export class CertificateService {
  constructor(private readonly prisma: PrismaService) {}

  async issueCertificate(
    actorUserId: string,
    dto: IssueCertificateDto,
    isGlobalAdmin: boolean,
  ) {
    await this.assertAuthorizedForBranch(
      actorUserId,
      dto.branchId,
      isGlobalAdmin,
    );

    if (dto.expiresAt && dto.expiresAt <= new Date()) {
      throw new BadRequestException(
        'Certificate expiration date must be in the future',
      );
    }

    const branch = await this.prisma.client.branch.findFirst({
      where: { id: dto.branchId, deletedAt: null, isActive: true },
      select: { id: true, name: true, code: true },
    });
    if (!branch) {
      throw new NotFoundException('Issuing school (branch) not found');
    }

    const traineeProfile = await this.prisma.client.traineeProfile.findFirst({
      where: { id: dto.traineeProfileId, deletedAt: null },
      select: { id: true, userId: true },
    });
    if (!traineeProfile) {
      throw new NotFoundException('Trainee profile not found');
    }

    let course: {
      id: string;
      licenseClass: LicenseClass;
      title: string;
    } | null = null;

    if (dto.courseId) {
      course = await this.prisma.client.course.findFirst({
        where: {
          id: dto.courseId,
          deletedAt: null,
          status: ContentPublishStatus.PUBLISHED,
        },
        select: { id: true, licenseClass: true, title: true },
      });
      if (!course) {
        throw new NotFoundException('Published course not found');
      }
      if (dto.licenseClass && course.licenseClass !== dto.licenseClass) {
        throw new BadRequestException(
          `Course license class ${course.licenseClass} does not match requested license class ${dto.licenseClass}`,
        );
      }
    }

    const enrollment = await this.prisma.client.enrollment.findFirst({
      where: {
        traineeProfileId: traineeProfile.id,
        deletedAt: null,
        status: {
          in: [
            EnrollmentStatus.ENROLLED,
            EnrollmentStatus.IN_TRAINING,
            EnrollmentStatus.TRAINING_COMPLETED,
            EnrollmentStatus.ELIGIBLE_FOR_NATIONAL_EXAM,
          ],
        },
        OR: [{ branchId: branch.id }, { branchId: null }],
        ...(dto.licenseClass || course?.licenseClass
          ? { licenseClass: dto.licenseClass ?? course!.licenseClass }
          : {}),
      },
      include: {
        package: { select: { packageType: true } },
      },
      orderBy: { createdAt: 'desc' },
    });

    if (!enrollment) {
      throw new BadRequestException(
        'Trainee does not have an eligible enrollment for this school and license class',
      );
    }

    const licenseClass =
      dto.licenseClass ?? course?.licenseClass ?? enrollment.licenseClass;
    const packageType = enrollment.package.packageType;

    await this.assertEligibility(
      traineeProfile.id,
      licenseClass,
      packageType,
      course?.id ?? null,
    );

    const now = new Date();
    const existingActive = await this.prisma.client.certificate.findFirst({
      where: {
        traineeProfileId: traineeProfile.id,
        status: CertificateStatus.ISSUED,
        ...(course
          ? { courseId: course.id }
          : { branchId: branch.id, licenseClass }),
        OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
      },
      select: { id: true },
    });

    if (existingActive) {
      throw new ConflictException(
        'An active certificate has already been issued for this trainee and program',
      );
    }

    const verificationToken = this.generateVerificationToken();
    const certificateNumber = this.generateCertificateNumber(now);
    const verificationUrl = this.buildVerificationUrl(verificationToken);

    const referenceId = await generateReferenceId(
      this.prisma.client,
      'certificate',
      CERTIFICATE_REFERENCE_PREFIX,
    );

    try {
      return await this.prisma.client.$transaction(async (tx) => {
        return tx.certificate.create({
          data: {
            referenceId,
            number: certificateNumber,
            verificationToken,
            verificationUrl,
            traineeProfileId: traineeProfile.id,
            branchId: branch.id,
            courseId: course?.id ?? null,
            licenseClass,
            status: CertificateStatus.ISSUED,
            qrPayload: verificationUrl,
            issuedAt: now,
            expiresAt: dto.expiresAt ?? null,
            issuedById: actorUserId,
          },
          include: certificateDetailInclude,
        });
      });
    } catch (error) {
      if (this.isUniqueConstraintError(error)) {
        throw new ConflictException(
          'An active certificate already exists for this trainee and program',
        );
      }
      throw error;
    }
  }

  async getById(
    actorUserId: string,
    certificateId: string,
    isGlobalAdmin: boolean,
    canManage: boolean,
  ) {
    const certificate = await this.prisma.client.certificate.findUnique({
      where: { id: certificateId },
      include: certificateDetailInclude,
    });
    if (!certificate) {
      throw new NotFoundException('Certificate not found');
    }

    await this.assertCanViewCertificate(
      actorUserId,
      certificate,
      isGlobalAdmin,
      canManage,
    );

    return certificate;
  }

  async getQrCode(
    actorUserId: string,
    certificateId: string,
    format: 'dataUrl' | 'svg',
    isGlobalAdmin: boolean,
    canManage: boolean,
  ) {
    const certificate = await this.getById(
      actorUserId,
      certificateId,
      isGlobalAdmin,
      canManage,
    );

    const verificationUrl =
      certificate.verificationUrl ??
      certificate.qrPayload ??
      this.buildVerificationUrl(certificate.verificationToken);

    const qrCode =
      format === 'svg'
        ? await QRCode.toString(verificationUrl, {
            type: 'svg',
            errorCorrectionLevel: 'M',
            margin: 2,
            width: 300,
          })
        : await QRCode.toDataURL(verificationUrl, {
            errorCorrectionLevel: 'M',
            margin: 2,
            width: 300,
          });

    return {
      number: certificate.number,
      status: certificate.status,
      verificationUrl,
      format,
      qrCode,
    };
  }

  async verifyPublic(token: string, ip?: string, userAgent?: string) {
    if (!token || !VERIFICATION_TOKEN_PATTERN.test(token)) {
      throw new NotFoundException({
        valid: false,
        verificationResult: 'NOT_FOUND',
        message: 'Certificate not found',
      });
    }

    const certificate = await this.prisma.client.certificate.findUnique({
      where: { verificationToken: token },
      select: {
        id: true,
        number: true,
        status: true,
        licenseClass: true,
        issuedAt: true,
        expiresAt: true,
        revokedAt: true,
        traineeProfile: {
          select: {
            user: {
              select: {
                name: true,
                firstName: true,
                lastName: true,
              },
            },
          },
        },
        branch: {
          select: {
            name: true,
            code: true,
          },
        },
        course: {
          select: {
            title: true,
            licenseClass: true,
          },
        },
      },
    });

    if (!certificate) {
      throw new NotFoundException({
        valid: false,
        verificationResult: 'NOT_FOUND',
        message: 'Certificate not found',
      });
    }

    const now = new Date();
    let verificationResult: 'VALID' | 'REVOKED' | 'EXPIRED';
    let effectiveStatus: CertificateStatus;

    if (certificate.status === CertificateStatus.REVOKED) {
      verificationResult = 'REVOKED';
      effectiveStatus = CertificateStatus.REVOKED;
    } else if (
      certificate.status === CertificateStatus.EXPIRED ||
      (certificate.expiresAt && certificate.expiresAt <= now)
    ) {
      verificationResult = 'EXPIRED';
      effectiveStatus = CertificateStatus.EXPIRED;
    } else {
      verificationResult = 'VALID';
      effectiveStatus = CertificateStatus.ISSUED;
    }

    await this.prisma.client.certificateVerificationLog.create({
      data: {
        certificateId: certificate.id,
        ip: ip ?? null,
        userAgent: userAgent ?? null,
        result: verificationResult.toLowerCase(),
      },
    });

    const user = certificate.traineeProfile.user;
    const traineeName =
      user.name?.trim() || `${user.firstName} ${user.lastName}`.trim();

    return {
      valid: verificationResult === 'VALID',
      verificationResult,
      certificate: {
        number: certificate.number,
        status: effectiveStatus,
        licenseClass: certificate.licenseClass,
        issuedAt: certificate.issuedAt,
        expiresAt: certificate.expiresAt,
        revokedAt: certificate.revokedAt,
        traineeName,
        issuingSchool: certificate.branch,
        course: certificate.course,
      },
    };
  }

  async revokeCertificate(
    actorUserId: string,
    certificateId: string,
    dto: RevokeCertificateDto,
    isGlobalAdmin: boolean,
  ) {
    const certificate = await this.prisma.client.certificate.findUnique({
      where: { id: certificateId },
      select: { id: true, branchId: true, status: true },
    });
    if (!certificate) {
      throw new NotFoundException('Certificate not found');
    }

    if (certificate.branchId) {
      await this.assertAuthorizedForBranch(
        actorUserId,
        certificate.branchId,
        isGlobalAdmin,
      );
    } else if (!isGlobalAdmin) {
      throw new ForbiddenException('Not authorized to revoke this certificate');
    }

    if (certificate.status === CertificateStatus.REVOKED) {
      throw new ConflictException('Certificate is already revoked');
    }

    return this.prisma.client.certificate.update({
      where: { id: certificate.id },
      data: {
        status: CertificateStatus.REVOKED,
        revokedAt: new Date(),
        revokedById: actorUserId,
        revokeReason: dto.reason.trim(),
      },
      include: certificateDetailInclude,
    });
  }

  async getMyCertificates(
    actorUserId: string,
    query: ListCertificatesQueryDto,
  ) {
    const trainee = await this.prisma.client.traineeProfile.findFirst({
      where: { userId: actorUserId, deletedAt: null },
      select: { id: true },
    });
    if (!trainee) {
      throw new NotFoundException('Trainee profile not found');
    }

    return this.listWithWhere(
      {
        traineeProfileId: trainee.id,
        ...(query.status ? { status: query.status } : {}),
        ...(query.licenseClass ? { licenseClass: query.licenseClass } : {}),
        ...(query.courseId ? { courseId: query.courseId } : {}),
      },
      query,
    );
  }

  async getTraineeCertificates(
    actorUserId: string,
    traineeProfileId: string,
    query: ListCertificatesQueryDto,
    isGlobalAdmin: boolean,
    canManage: boolean,
  ) {
    const trainee = await this.prisma.client.traineeProfile.findFirst({
      where: { id: traineeProfileId, deletedAt: null },
      select: { id: true, userId: true },
    });
    if (!trainee) {
      throw new NotFoundException('Trainee profile not found');
    }

    const isOwner = trainee.userId === actorUserId;
    let allowedBranchIds: string[] | null = null;

    if (!isOwner && !isGlobalAdmin) {
      if (!canManage) {
        throw new ForbiddenException(
          'Trainees may only view their own certificates',
        );
      }
      allowedBranchIds = await this.getManagedBranchIds(actorUserId);
      if (allowedBranchIds.length === 0) {
        throw new ForbiddenException(
          'Not authorized to view certificates for this trainee',
        );
      }
    }

    return this.listWithWhere(
      {
        traineeProfileId,
        ...(allowedBranchIds ? { branchId: { in: allowedBranchIds } } : {}),
        ...(query.status ? { status: query.status } : {}),
        ...(query.licenseClass ? { licenseClass: query.licenseClass } : {}),
        ...(query.courseId ? { courseId: query.courseId } : {}),
      },
      query,
    );
  }

  async getSchoolCertificates(
    actorUserId: string,
    branchId: string,
    query: ListCertificatesQueryDto,
    isGlobalAdmin: boolean,
  ) {
    await this.assertAuthorizedForBranch(actorUserId, branchId, isGlobalAdmin);

    const branch = await this.prisma.client.branch.findFirst({
      where: { id: branchId, deletedAt: null },
      select: { id: true },
    });
    if (!branch) {
      throw new NotFoundException('School (branch) not found');
    }

    return this.listWithWhere(
      {
        branchId,
        ...(query.status ? { status: query.status } : {}),
        ...(query.licenseClass ? { licenseClass: query.licenseClass } : {}),
        ...(query.courseId ? { courseId: query.courseId } : {}),
      },
      query,
    );
  }

  async getHistory(
    actorUserId: string,
    query: ListCertificatesQueryDto,
    isGlobalAdmin: boolean,
  ) {
    let branchFilter: Prisma.CertificateWhereInput = {};
    if (!isGlobalAdmin) {
      const managedBranchIds = await this.getManagedBranchIds(actorUserId);
      if (query.branchId) {
        if (!managedBranchIds.includes(query.branchId)) {
          throw new ForbiddenException(
            'Not authorized to view certificates for this school',
          );
        }
        branchFilter = { branchId: query.branchId };
      } else {
        if (managedBranchIds.length === 0) {
          throw new ForbiddenException(
            'Not authorized to view school certificate history',
          );
        }
        branchFilter = { branchId: { in: managedBranchIds } };
      }
    } else if (query.branchId) {
      branchFilter = { branchId: query.branchId };
    }

    return this.listWithWhere(
      {
        ...branchFilter,
        ...(query.status ? { status: query.status } : {}),
        ...(query.licenseClass ? { licenseClass: query.licenseClass } : {}),
        ...(query.courseId ? { courseId: query.courseId } : {}),
      },
      query,
    );
  }

  private async listWithWhere(
    where: Prisma.CertificateWhereInput,
    query: ListCertificatesQueryDto,
  ) {
    const limit = Math.min(query.limit ?? 20, 100);
    const offset = query.offset ?? 0;

    const [data, total] = await this.prisma.client.$transaction([
      this.prisma.client.certificate.findMany({
        where,
        include: certificateDetailInclude,
        orderBy: [{ issuedAt: 'desc' }, { createdAt: 'desc' }],
        take: limit,
        skip: offset,
      }),
      this.prisma.client.certificate.count({ where }),
    ]);

    return { data, total, limit, offset };
  }

  private async assertEligibility(
    traineeProfileId: string,
    licenseClass: LicenseClass,
    packageType: PackageType,
    courseId: string | null,
  ) {
    if (packageType !== PackageType.PRACTICAL && courseId) {
      const publishedLessons = await this.prisma.client.lesson.count({
        where: {
          status: ContentPublishStatus.PUBLISHED,
          module: {
            courseId,
            status: ContentPublishStatus.PUBLISHED,
          },
        },
      });
      if (publishedLessons === 0) {
        throw new BadRequestException(
          'Course has no published lessons to satisfy completion requirements',
        );
      }

      const completedLessons = await this.prisma.client.lessonProgress.count({
        where: {
          traineeProfileId,
          completed: true,
          lesson: {
            status: ContentPublishStatus.PUBLISHED,
            module: {
              courseId,
              status: ContentPublishStatus.PUBLISHED,
            },
          },
        },
      });

      if (completedLessons < publishedLessons) {
        throw new BadRequestException(
          `Trainee has completed ${completedLessons} of ${publishedLessons} required course lessons`,
        );
      }
    }

    if (packageType !== PackageType.PRACTICAL) {
      const passedExam = await this.prisma.client.examAttempt.findFirst({
        where: {
          traineeProfileId,
          status: ExamAttemptStatus.SCORED,
          passed: true,
          exam: courseId ? { courseId } : { licenseClass },
        },
        select: { id: true },
      });
      if (!passedExam) {
        throw new BadRequestException(
          'Trainee has not passed the required theory examination',
        );
      }
    }

    if (packageType !== PackageType.THEORY) {
      const passedPractical =
        await this.prisma.client.practicalAssessment.findFirst({
          where: {
            traineeProfileId,
            status: PracticalAssessmentStatus.SUBMITTED,
            passed: true,
            licenseClass,
          },
          select: { id: true },
        });
      if (!passedPractical) {
        throw new BadRequestException(
          'Trainee has not passed the required practical driving assessment',
        );
      }
    }
  }

  private async assertAuthorizedForBranch(
    actorUserId: string,
    branchId: string,
    isGlobalAdmin: boolean,
  ) {
    if (isGlobalAdmin) return;

    const membership = await this.prisma.client.branchMembership.findFirst({
      where: {
        branchId,
        userId: actorUserId,
        isActive: true,
        role: {
          in: [DsimsOperationalRole.MANAGEMENT, DsimsOperationalRole.REGISTRAR],
        },
      },
      select: { id: true },
    });

    if (!membership) {
      throw new ForbiddenException(
        'Not authorized to manage certificates for this school',
      );
    }
  }

  private async getManagedBranchIds(actorUserId: string): Promise<string[]> {
    const memberships = await this.prisma.client.branchMembership.findMany({
      where: {
        userId: actorUserId,
        isActive: true,
        role: {
          in: [DsimsOperationalRole.MANAGEMENT, DsimsOperationalRole.REGISTRAR],
        },
      },
      select: { branchId: true },
    });
    return memberships.map((m) => m.branchId);
  }

  private async assertCanViewCertificate(
    actorUserId: string,
    certificate: {
      branchId: string | null;
      traineeProfile: { userId: string };
    },
    isGlobalAdmin: boolean,
    canManage: boolean,
  ) {
    if (isGlobalAdmin) return;
    if (certificate.traineeProfile.userId === actorUserId) return;

    if (canManage && certificate.branchId) {
      await this.assertAuthorizedForBranch(
        actorUserId,
        certificate.branchId,
        false,
      );
      return;
    }

    throw new ForbiddenException('Not authorized to access this certificate');
  }

  private generateVerificationToken(): string {
    return randomBytes(24).toString('base64url');
  }

  private generateCertificateNumber(now: Date): string {
    const year = now.getUTCFullYear();
    const randomHex = randomBytes(5).toString('hex').toUpperCase();
    return `CERT-${year}-${randomHex}`;
  }

  private buildVerificationUrl(token: string): string {
    const rawBase =
      process.env.BASE_URL ||
      process.env.BETTER_AUTH_URL ||
      'http://localhost:3000';
    const base = rawBase.replace(/\/+$/, '');
    return `${base}/api/v1/learning/certificates/verify/${token}`;
  }

  private isUniqueConstraintError(error: unknown): boolean {
    if (error === null || typeof error !== 'object') return false;
    return (error as { code?: string }).code === 'P2002';
  }
}
