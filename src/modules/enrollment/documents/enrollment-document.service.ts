import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  DocumentVerificationStatus,
  EnrollmentDocumentType,
} from '../../../../prisma/generated/client';
import { generateReferenceId } from '../../../utils/reference-id';
import { EnrollmentActivationService } from '../shared/enrollment-activation.service';
import { EnrollmentRepository } from '../shared/enrollment.repository';
import {
  assertEducationGrade,
  assertIdentityDocumentRules,
} from '../shared/enrollment.rules';
import { OpsNotifyService } from '../../operations/ops-notify.service';
import { CreateEnrollmentDocumentDto } from './dto/create-enrollment-document.dto';
import { ReviewEnrollmentDocumentDto } from './dto/review-enrollment-document.dto';

@Injectable()
export class EnrollmentDocumentService {
  constructor(
    private readonly enrollments: EnrollmentRepository,
    private readonly activation: EnrollmentActivationService,
    private readonly notify?: OpsNotifyService,
  ) {}

  async addDocument(
    actorUserId: string,
    enrollmentId: string,
    dto: CreateEnrollmentDocumentDto,
    canManage: boolean,
  ) {
    const enrollment = await this.enrollments.findEnrollmentById(enrollmentId);
    if (!enrollment) throw new NotFoundException('Enrollment not found');
    if (!canManage && enrollment.traineeProfile.userId !== actorUserId) {
      throw new ForbiddenException('Not allowed to upload for this enrollment');
    }
    if (!dto.documentId && !dto.fileUrl) {
      throw new BadRequestException('documentId or fileUrl is required');
    }

    try {
      assertIdentityDocumentRules(enrollment.documents, dto.documentType);
    } catch (err) {
      throw new BadRequestException(
        err instanceof Error ? err.message : 'Invalid identity documents',
      );
    }

    const sameType = enrollment.documents.find(
      (d) => d.documentType === dto.documentType,
    );
    if (sameType && sameType.status !== DocumentVerificationStatus.REJECTED) {
      throw new BadRequestException(
        `A ${dto.documentType} document is already uploaded for this enrollment`,
      );
    }

    const doc = sameType
      ? await this.enrollments.client.enrollmentDocument.update({
          where: { id: sameType.id },
          data: {
            documentId: dto.documentId,
            fileUrl: dto.fileUrl,
            status: DocumentVerificationStatus.PENDING,
            rejectReason: null,
            reviewedById: null,
            reviewedAt: null,
          },
        })
      : await this.enrollments.client.enrollmentDocument.create({
          data: {
            referenceId: await generateReferenceId(
              this.enrollments.client,
              'enrollmentDocument',
              'EDC',
            ),
            enrollmentId,
            documentType: dto.documentType,
            documentId: dto.documentId,
            fileUrl: dto.fileUrl,
            status: DocumentVerificationStatus.PENDING,
          },
        });

    const documentsStatus =
      await this.enrollments.rollupDocumentsStatus(enrollmentId);
    await this.enrollments.client.enrollment.update({
      where: { id: enrollmentId },
      data: { documentsStatus },
    });

    return doc;
  }

  async reviewDocument(
    reviewerId: string,
    enrollmentId: string,
    documentId: string,
    dto: ReviewEnrollmentDocumentDto,
  ) {
    if (
      dto.status !== DocumentVerificationStatus.APPROVED &&
      dto.status !== DocumentVerificationStatus.REJECTED
    ) {
      throw new BadRequestException(
        'Review status must be APPROVED or REJECTED',
      );
    }
    if (
      dto.status === DocumentVerificationStatus.REJECTED &&
      !dto.rejectReason
    ) {
      throw new BadRequestException('rejectReason is required when rejecting');
    }

    const enrollment = await this.enrollments.findEnrollmentById(enrollmentId);
    if (!enrollment) throw new NotFoundException('Enrollment not found');

    const existing = await this.enrollments.client.enrollmentDocument.findFirst(
      {
        where: { id: documentId, enrollmentId },
      },
    );
    if (!existing) throw new NotFoundException('Enrollment document not found');

    if (
      dto.status === DocumentVerificationStatus.APPROVED &&
      existing.documentType === EnrollmentDocumentType.EDUCATION_CERTIFICATE
    ) {
      const grade = dto.highestGrade ?? enrollment.traineeProfile.highestGrade;
      try {
        assertEducationGrade(enrollment.licenseCategory, grade);
      } catch (err) {
        throw new BadRequestException(
          err instanceof Error ? err.message : 'Education requirement not met',
        );
      }
      if (dto.highestGrade != null) {
        await this.enrollments.client.traineeProfile.update({
          where: { id: enrollment.traineeProfileId },
          data: { highestGrade: dto.highestGrade },
        });
      }
    }

    const doc = await this.enrollments.client.enrollmentDocument.update({
      where: { id: documentId },
      data: {
        status: dto.status,
        rejectReason:
          dto.status === DocumentVerificationStatus.REJECTED
            ? dto.rejectReason
            : null,
        reviewedById: reviewerId,
        reviewedAt: new Date(),
      },
    });

    const documentsStatus =
      await this.enrollments.rollupDocumentsStatus(enrollmentId);
    await this.enrollments.client.enrollment.update({
      where: { id: enrollmentId },
      data: { documentsStatus },
    });

    await this.activation.tryActivateQuietly(enrollmentId, reviewerId);

    await this.notify?.notifyUser(
      enrollment.traineeProfile.userId,
      dto.status === DocumentVerificationStatus.APPROVED
        ? 'Enrollment document approved'
        : 'Enrollment document rejected',
      dto.status === DocumentVerificationStatus.APPROVED
        ? `Your ${existing.documentType} document was approved.`
        : `Your ${existing.documentType} document was rejected. ${dto.rejectReason ?? ''} Upload a replacement file to continue.`.trim(),
      'ENROLLMENT',
      enrollmentId,
      reviewerId,
    );

    return doc;
  }

  async listDocuments(
    actorUserId: string,
    enrollmentId: string,
    canManage: boolean,
  ) {
    const enrollment = await this.enrollments.findEnrollmentById(enrollmentId);
    if (!enrollment) throw new NotFoundException('Enrollment not found');
    if (!canManage && enrollment.traineeProfile.userId !== actorUserId) {
      throw new ForbiddenException('Not allowed to view these documents');
    }
    return enrollment.documents;
  }
}
