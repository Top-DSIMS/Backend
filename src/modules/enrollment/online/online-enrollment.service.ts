import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  EnrollmentStatus,
  RegistrationChannel,
} from '../../../../prisma/generated/client';
import { EnrollmentCreateService } from '../shared/enrollment-create.service';
import { EnrollmentRepository } from '../shared/enrollment.repository';
import { TraineeProfileService } from '../profile/trainee-profile.service';
import { CreateOnlineEnrollmentDto } from './dto/create-online-enrollment.dto';

@Injectable()
export class OnlineEnrollmentService {
  constructor(
    private readonly enrollments: EnrollmentRepository,
    private readonly profiles: TraineeProfileService,
    private readonly createEnrollment: EnrollmentCreateService,
  ) {}

  async create(userId: string, dto: CreateOnlineEnrollmentDto) {
    const profile = await this.profiles.getOrCreateProfile(userId);
    if (profile.highestGrade == null) {
      throw new BadRequestException(
        'Highest completed grade is required before enrollment',
      );
    }
    return this.createEnrollment.createEnrollment({
      actorUserId: userId,
      traineeProfileId: profile.id,
      traineeUserId: userId,
      packageId: dto.packageId,
      branchId: dto.branchId,
      licenseCategory: dto.licenseCategory,
      paymentOption: dto.paymentOption,
      channel: RegistrationChannel.ONLINE,
      promoCode: dto.promoCode,
      referralCode: dto.referralCode,
      highestGrade: profile.highestGrade,
    });
  }

  async listForActor(
    userId: string,
    opts: {
      status?: EnrollmentStatus;
      limit?: number;
      offset?: number;
      all?: boolean;
    },
  ) {
    const limit = Math.min(opts.limit ?? 20, 100);
    const offset = opts.offset ?? 0;
    const profile = await this.enrollments.client.traineeProfile.findUnique({
      where: { userId },
    });

    if (!opts.all) {
      if (!profile) {
        return { data: [], total: 0, limit, offset };
      }
      const [data, total] = await this.enrollments.findEnrollments({
        traineeProfileId: profile.id,
        status: opts.status,
        limit,
        offset,
      });
      return { data, total, limit, offset };
    }

    const [data, total] = await this.enrollments.findEnrollments({
      status: opts.status,
      limit,
      offset,
    });
    return { data, total, limit, offset };
  }

  async getForActor(userId: string, enrollmentId: string, canManage: boolean) {
    const enrollment = await this.enrollments.findEnrollmentById(enrollmentId);
    if (!enrollment) throw new NotFoundException('Enrollment not found');
    if (!canManage && enrollment.traineeProfile.userId !== userId) {
      throw new ForbiddenException('Not allowed to view this enrollment');
    }
    return enrollment;
  }
}
