import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { DocumentVerificationStatus } from '../../../../prisma/generated/client';
import { generateReferenceId } from '../../../utils/reference-id';
import { EnrollmentRepository } from '../shared/enrollment.repository';
import { CreateEnrollmentDocumentDto } from './dto/create-enrollment-document.dto';
import { ReviewEnrollmentDocumentDto } from './dto/review-enrollment-document.dto';

@Injectable()
export class EnrollmentDocumentService {
  constructor(private readonly enrollments: EnrollmentRepository) {}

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

    const referenceId = await generateReferenceId(
      this.enrollments.client,
      'enrollmentDocument',
      'EDC',
    );

    const doc = await this.enrollments.client.enrollmentDocument.create({
      data: {
        referenceId,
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

    return doc;
  }
}
