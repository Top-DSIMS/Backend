import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../../prisma/prisma.service';
import { generateReferenceId } from '../../../utils/reference-id';
import { CreateGuardianLinkDto } from './dto/create-guardian-link.dto';
import { UpdateTraineeProfileDto } from './dto/update-trainee-profile.dto';

@Injectable()
export class TraineeProfileService {
  constructor(private readonly prisma: PrismaService) {}

  async getOrCreateProfile(userId: string) {
    let profile = await this.prisma.client.traineeProfile.findUnique({
      where: { userId },
      include: {
        user: {
          select: {
            id: true,
            email: true,
            name: true,
            phoneNumber: true,
            onboardingCompleted: true,
            addresses: true,
          },
        },
      },
    });
    if (!profile) {
      const referenceId = await generateReferenceId(
        this.prisma.client,
        'traineeProfile',
        'TRN',
      );
      profile = await this.prisma.client.traineeProfile.create({
        data: { referenceId, userId },
        include: {
          user: {
            select: {
              id: true,
              email: true,
              name: true,
              phoneNumber: true,
              onboardingCompleted: true,
              addresses: true,
            },
          },
        },
      });
    }
    return profile;
  }

  async updateProfile(userId: string, dto: UpdateTraineeProfileDto) {
    const profile = await this.getOrCreateProfile(userId);

    if (dto.nationalId) {
      const dup = await this.prisma.client.traineeProfile.findFirst({
        where: {
          nationalId: dto.nationalId,
          NOT: { id: profile.id },
        },
      });
      if (dup) {
        throw new ConflictException(
          'Another trainee already uses this national ID',
        );
      }
    }

    if (dto.faydaId) {
      const dup = await this.prisma.client.traineeProfile.findFirst({
        where: {
          faydaId: dto.faydaId,
          NOT: { id: profile.id },
        },
      });
      if (dup) {
        throw new ConflictException(
          'Another trainee already uses this Fayda ID',
        );
      }
    }

    if (dto.passportNumber) {
      const dup = await this.prisma.client.traineeProfile.findFirst({
        where: {
          passportNumber: dto.passportNumber,
          NOT: { id: profile.id },
        },
      });
      if (dup) {
        throw new ConflictException(
          'Another trainee already uses this passport number',
        );
      }
    }

    if (dto.birthCertificateNumber) {
      const dup = await this.prisma.client.traineeProfile.findFirst({
        where: {
          birthCertificateNumber: dto.birthCertificateNumber,
          NOT: { id: profile.id },
        },
      });
      if (dup) {
        throw new ConflictException(
          'Another trainee already uses this birth certificate number',
        );
      }
    }

    if (dto.phoneNumber) {
      const phoneDup = await this.prisma.client.user.findFirst({
        where: {
          phoneNumber: dto.phoneNumber,
          NOT: { id: userId },
        },
      });
      if (phoneDup) {
        throw new ConflictException(
          'Another account already uses this phone number',
        );
      }
    }

    const updated = await this.prisma.client.$transaction(async (tx) => {
      await tx.traineeProfile.update({
        where: { id: profile.id },
        data: {
          dateOfBirth: dto.dateOfBirth ? new Date(dto.dateOfBirth) : undefined,
          nationalId: dto.nationalId,
          faydaId: dto.faydaId,
          passportNumber: dto.passportNumber,
          birthCertificateNumber: dto.birthCertificateNumber,
          highestGrade: dto.highestGrade,
          preferredLanguage: dto.preferredLanguage,
          photoUrl: dto.photoUrl,
          emergencyContactName: dto.emergencyContactName,
          emergencyContactPhone: dto.emergencyContactPhone,
        },
      });

      if (dto.phoneNumber !== undefined) {
        await tx.user.update({
          where: { id: userId },
          data: { phoneNumber: dto.phoneNumber },
        });
      }

      if (dto.street && dto.country) {
        await tx.address.upsert({
          where: { userId },
          update: {
            street: dto.street,
            city: dto.city,
            state: dto.state,
            country: dto.country,
            postalCode: dto.postalCode,
          },
          create: {
            userId,
            street: dto.street,
            city: dto.city,
            state: dto.state,
            country: dto.country,
            postalCode: dto.postalCode,
          },
        });
      }

      const complete =
        Boolean(dto.dateOfBirth || profile.dateOfBirth) &&
        Boolean(
          dto.nationalId ||
          dto.faydaId ||
          dto.passportNumber ||
          dto.birthCertificateNumber ||
          profile.nationalId ||
          profile.faydaId ||
          profile.passportNumber ||
          profile.birthCertificateNumber,
        ) &&
        Boolean(dto.highestGrade || profile.highestGrade);

      if (complete) {
        await tx.user.update({
          where: { id: userId },
          data: { onboardingCompleted: true },
        });
      }

      return tx.traineeProfile.findUniqueOrThrow({
        where: { id: profile.id },
        include: {
          user: {
            select: {
              id: true,
              email: true,
              name: true,
              phoneNumber: true,
              onboardingCompleted: true,
              addresses: true,
            },
          },
        },
      });
    });

    return updated;
  }

  async linkGuardian(traineeUserId: string, dto: CreateGuardianLinkDto) {
    if (!dto.consentAccepted) {
      throw new BadRequestException('Guardian consent is required');
    }

    let guardianUserId = dto.guardianUserId;
    if (!guardianUserId) {
      if (!dto.guardianEmail) {
        throw new BadRequestException(
          'guardianUserId or guardianEmail is required',
        );
      }
      const guardian = await this.prisma.client.user.findUnique({
        where: { email: dto.guardianEmail },
      });
      if (!guardian) {
        throw new NotFoundException(
          'Guardian user not found — ask them to register first',
        );
      }
      guardianUserId = guardian.id;
      if (dto.guardianPhone) {
        await this.prisma.client.user.update({
          where: { id: guardianUserId },
          data: { phoneNumber: dto.guardianPhone },
        });
      }
    }

    if (guardianUserId === traineeUserId) {
      throw new BadRequestException('Cannot link yourself as guardian');
    }

    return this.prisma.client.guardianLink.upsert({
      where: {
        guardianUserId_traineeUserId: {
          guardianUserId,
          traineeUserId,
        },
      },
      update: {
        relationship: dto.relationship,
        consentAccepted: true,
        consentAt: new Date(),
      },
      create: {
        guardianUserId,
        traineeUserId,
        relationship: dto.relationship,
        consentAccepted: true,
        consentAt: new Date(),
      },
    });
  }
}
