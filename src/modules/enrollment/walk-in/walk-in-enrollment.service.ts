import { randomBytes } from 'crypto';
import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  DocumentVerificationStatus,
  DsimsOperationalRole,
  RegistrationChannel,
} from '../../../../prisma/generated/client';
import { AuthService } from '../../../auth/auth.service';
import { generateReferenceId } from '../../../utils/reference-id';
import { EnrollmentActivationService } from '../shared/enrollment-activation.service';
import { EnrollmentCreateService } from '../shared/enrollment-create.service';
import { EnrollmentRepository } from '../shared/enrollment.repository';
import { assertIdentityDocumentRules } from '../shared/enrollment.rules';
import { CreateWalkInEnrollmentDto } from './dto/create-walk-in-enrollment.dto';

function randomTempPassword(): string {
  return `Tmp!${randomBytes(9).toString('base64url')}A1`;
}

@Injectable()
export class WalkInEnrollmentService {
  constructor(
    private readonly auth: AuthService,
    private readonly enrollments: EnrollmentRepository,
    private readonly activation: EnrollmentActivationService,
    private readonly createEnrollment: EnrollmentCreateService,
  ) {}

  async createWalkIn(registrarUserId: string, dto: CreateWalkInEnrollmentDto) {
    const existing = await this.enrollments.client.user.findUnique({
      where: { email: dto.email },
    });

    await this.assertUniqueIdentity(dto, existing?.id);

    if (dto.documents?.length) {
      try {
        assertIdentityDocumentRules(dto.documents);
      } catch (err) {
        throw new BadRequestException(
          err instanceof Error ? err.message : 'Invalid identity documents',
        );
      }
    }

    const pkg = await this.enrollments.client.trainingPackage.findFirst({
      where: { id: dto.packageId, isActive: true, deletedAt: null },
    });
    if (!pkg) throw new NotFoundException('Training package not found');

    const branchId = dto.branchId ?? pkg.branchId ?? undefined;
    const password = dto.password ?? randomTempPassword();

    let traineeUserId: string;
    let traineeUser: { id: string; email: string };
    let createdAccount = false;
    if (existing) {
      const existingProfile =
        await this.enrollments.client.traineeProfile.findUnique({
          where: { userId: existing.id },
        });
      if (!existingProfile) {
        throw new ConflictException(
          'A user with this email already exists and is not a trainee',
        );
      }
      traineeUserId = existing.id;
      traineeUser = { id: existing.id, email: existing.email };
    } else {
      const { data: signup } = await this.auth.signUpTrainee({
        email: dto.email,
        password,
        name: dto.name,
        phoneNumber: dto.phoneNumber,
        branchId,
      });
      traineeUserId = signup.user.id;
      traineeUser = { id: signup.user.id, email: signup.user.email };
      createdAccount = true;
    }

    const profile =
      await this.enrollments.client.traineeProfile.findUniqueOrThrow({
        where: { userId: traineeUserId },
      });

    await this.enrollments.client.traineeProfile.update({
      where: { id: profile.id },
      data: {
        nationalId: dto.nationalId,
        faydaId: dto.faydaId,
        passportNumber: dto.passportNumber,
        birthCertificateNumber: dto.birthCertificateNumber,
        highestGrade: dto.highestGrade,
        dateOfBirth: dto.dateOfBirth ? new Date(dto.dateOfBirth) : undefined,
      },
    });

    if (branchId) {
      await this.enrollments.client.branchMembership.upsert({
        where: {
          branchId_userId_role: {
            branchId,
            userId: traineeUserId,
            role: DsimsOperationalRole.TRAINEE,
          },
        },
        update: { isActive: true },
        create: {
          branchId,
          userId: traineeUserId,
          role: DsimsOperationalRole.TRAINEE,
          isPrimary: true,
          isActive: true,
        },
      });
    }

    const enrollment = await this.createEnrollment.createEnrollment({
      actorUserId: registrarUserId,
      traineeProfileId: profile.id,
      traineeUserId,
      packageId: dto.packageId,
      branchId,
      licenseCategory: dto.licenseCategory,
      paymentOption: dto.paymentOption,
      channel: RegistrationChannel.WALK_IN,
      promoCode: dto.promoCode,
      referralCode: dto.referralCode,
      highestGrade: dto.highestGrade,
    });

    if (!enrollment) {
      throw new NotFoundException('Enrollment was not created');
    }

    if (dto.documents?.length) {
      for (const doc of dto.documents) {
        if (!doc.documentId && !doc.fileUrl) continue;
        const docRef = await generateReferenceId(
          this.enrollments.client,
          'enrollmentDocument',
          'EDC',
        );
        await this.enrollments.client.enrollmentDocument.create({
          data: {
            referenceId: docRef,
            enrollmentId: enrollment.id,
            documentType: doc.documentType,
            documentId: doc.documentId,
            fileUrl: doc.fileUrl,
            status: DocumentVerificationStatus.PENDING,
          },
        });
      }
      const documentsStatus = await this.enrollments.rollupDocumentsStatus(
        enrollment.id,
      );
      await this.enrollments.client.enrollment.update({
        where: { id: enrollment.id },
        data: { documentsStatus },
      });
    }

    const full = await this.enrollments.findEnrollmentById(enrollment.id);
    return {
      enrollment: full,
      temporaryPassword: createdAccount && !dto.password ? password : undefined,
      user: traineeUser,
    };
  }

  activate(enrollmentId: string, actorUserId?: string) {
    return this.activation.tryActivate(enrollmentId, actorUserId);
  }

  private async assertUniqueIdentity(
    dto: CreateWalkInEnrollmentDto,
    existingUserId?: string,
  ) {
    const exclude = existingUserId
      ? { userId: { not: existingUserId } }
      : undefined;
    const checks: Array<[string | undefined, Record<string, string>, string]> =
      [
        [dto.nationalId, { nationalId: dto.nationalId ?? '' }, 'national ID'],
        [dto.faydaId, { faydaId: dto.faydaId ?? '' }, 'Fayda ID'],
        [
          dto.passportNumber,
          { passportNumber: dto.passportNumber ?? '' },
          'passport number',
        ],
        [
          dto.birthCertificateNumber,
          { birthCertificateNumber: dto.birthCertificateNumber ?? '' },
          'birth certificate number',
        ],
      ];
    for (const [value, where, label] of checks) {
      if (!value) continue;
      const dup = await this.enrollments.client.traineeProfile.findFirst({
        where: { ...where, ...exclude },
      });
      if (dup) {
        throw new ConflictException(
          `Another trainee already uses this ${label}`,
        );
      }
    }
  }
}
