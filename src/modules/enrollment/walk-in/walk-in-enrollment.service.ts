import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  DocumentVerificationStatus,
  DsimsOperationalRole,
  EnrollmentStatus,
  InvoiceStatus,
  RegistrationChannel,
} from '../../../../prisma/generated/client';
import { AuthService } from '../../../auth/auth.service';
import { InvoiceService } from '../../financial/invoice/invoice.service';
import { generateReferenceId } from '../../../utils/reference-id';
import {
  DEFAULT_DEPOSIT_FRACTION,
  ENROLLMENT_RELATED_ENTITY,
} from '../shared/enrollment.constants';
import { EnrollmentActivationService } from '../shared/enrollment-activation.service';
import { EnrollmentRepository } from '../shared/enrollment.repository';
import { CreateEnrollmentDepositDto } from './dto/create-enrollment-deposit.dto';
import { CreateWalkInEnrollmentDto } from './dto/create-walk-in-enrollment.dto';

function randomTempPassword(): string {
  return `Tmp!${Math.random().toString(36).slice(2, 10)}A1`;
}

@Injectable()
export class WalkInEnrollmentService {
  constructor(
    private readonly auth: AuthService,
    private readonly enrollments: EnrollmentRepository,
    private readonly activation: EnrollmentActivationService,
    private readonly invoices: InvoiceService,
  ) {}

  async createWalkIn(registrarUserId: string, dto: CreateWalkInEnrollmentDto) {
    const existing = await this.enrollments.client.user.findUnique({
      where: { email: dto.email },
    });
    if (existing) {
      throw new ConflictException('A user with this email already exists');
    }

    if (dto.nationalId) {
      const dup = await this.enrollments.client.traineeProfile.findFirst({
        where: { nationalId: dto.nationalId },
      });
      if (dup) {
        throw new ConflictException(
          'Another trainee already uses this national ID',
        );
      }
    }

    const pkg = await this.enrollments.client.trainingPackage.findFirst({
      where: { id: dto.packageId, isActive: true, deletedAt: null },
    });
    if (!pkg) throw new NotFoundException('Training package not found');

    const branchId = dto.branchId ?? pkg.branchId ?? undefined;
    const password = dto.password ?? randomTempPassword();

    const { data: signup } = await this.auth.signUpTrainee({
      email: dto.email,
      password,
      name: dto.name,
      phoneNumber: dto.phoneNumber,
      branchId,
    });

    const profile =
      await this.enrollments.client.traineeProfile.findUniqueOrThrow({
        where: { userId: signup.user.id },
      });

    await this.enrollments.client.traineeProfile.update({
      where: { id: profile.id },
      data: {
        nationalId: dto.nationalId,
        dateOfBirth: dto.dateOfBirth ? new Date(dto.dateOfBirth) : undefined,
      },
    });

    if (branchId) {
      await this.enrollments.client.branchMembership.upsert({
        where: {
          branchId_userId_role: {
            branchId,
            userId: signup.user.id,
            role: DsimsOperationalRole.TRAINEE,
          },
        },
        update: { isActive: true },
        create: {
          branchId,
          userId: signup.user.id,
          role: DsimsOperationalRole.TRAINEE,
          isPrimary: true,
          isActive: true,
        },
      });
    }

    const referenceId = await generateReferenceId(
      this.enrollments.client,
      'enrollment',
      'ENR',
    );

    const enrollment = await this.enrollments.client.enrollment.create({
      data: {
        referenceId,
        traineeProfileId: profile.id,
        packageId: pkg.id,
        branchId,
        licenseClass: dto.licenseClass ?? pkg.licenseClass,
        registrationChannel: RegistrationChannel.WALK_IN,
        status: EnrollmentStatus.PENDING,
        createdById: registrarUserId,
      },
    });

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
      temporaryPassword: dto.password ? undefined : password,
      user: signup.user,
    };
  }

  async createDeposit(
    actorUserId: string,
    enrollmentId: string,
    dto: CreateEnrollmentDepositDto,
    canMarkPaid: boolean,
  ) {
    const enrollment = await this.enrollments.findEnrollmentById(enrollmentId);
    if (!enrollment) throw new NotFoundException('Enrollment not found');

    const isOwner = enrollment.traineeProfile.userId === actorUserId;
    if (!isOwner && !canMarkPaid) {
      throw new BadRequestException(
        'Not allowed to create deposit for enrollment',
      );
    }

    const amount =
      dto.amount ??
      (Number(enrollment.package.basePrice) * DEFAULT_DEPOSIT_FRACTION).toFixed(
        4,
      );

    const invoice = await this.invoices.createDraft({
      userId: enrollment.traineeProfile.userId,
      currencyCode: enrollment.package.currencyCode,
      relatedEntityType: ENROLLMENT_RELATED_ENTITY,
      relatedEntityId: enrollment.id,
    });

    await this.invoices.addChargeItem({
      invoiceId: invoice.id,
      userId: enrollment.traineeProfile.userId,
      description: `Enrollment deposit (${enrollment.referenceId})`,
      quantity: '1',
      unitAmount: amount,
      type: 'SERVICE',
    });

    const issued = await this.invoices.issueOpen(
      invoice.id,
      enrollment.traineeProfile.userId,
    );

    if (dto.markPaid) {
      if (!canMarkPaid) {
        throw new BadRequestException('Only registrars can mark deposit paid');
      }
      await this.enrollments.client.invoice.update({
        where: { id: issued.id },
        data: {
          status: InvoiceStatus.PAID,
          amountPaid: issued.total,
          amountDue: 0,
          paidAt: new Date(),
        },
      });
    }

    return this.enrollments.client.invoice.findUniqueOrThrow({
      where: { id: issued.id },
      include: { chargeItems: true },
    });
  }

  activate(enrollmentId: string) {
    return this.activation.tryActivate(enrollmentId);
  }
}
