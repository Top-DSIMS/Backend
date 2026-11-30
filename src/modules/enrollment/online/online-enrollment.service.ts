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
import { generateReferenceId } from '../../../utils/reference-id';
import { EnrollmentRepository } from '../shared/enrollment.repository';
import { TraineeProfileService } from '../profile/trainee-profile.service';
import { CreateOnlineEnrollmentDto } from './dto/create-online-enrollment.dto';

@Injectable()
export class OnlineEnrollmentService {
  constructor(
    private readonly enrollments: EnrollmentRepository,
    private readonly profiles: TraineeProfileService,
  ) {}

  async create(userId: string, dto: CreateOnlineEnrollmentDto) {
    const profile = await this.profiles.getOrCreateProfile(userId);
    const pkg = await this.enrollments.client.trainingPackage.findFirst({
      where: { id: dto.packageId, isActive: true, deletedAt: null },
    });
    if (!pkg) throw new NotFoundException('Training package not found');

    const branchId = dto.branchId ?? pkg.branchId ?? undefined;
    if (branchId) {
      const branch = await this.enrollments.client.branch.findFirst({
        where: { id: branchId, isActive: true, deletedAt: null },
      });
      if (!branch) throw new BadRequestException('Invalid branch');
    }

    const referenceId = await generateReferenceId(
      this.enrollments.client,
      'enrollment',
      'ENR',
    );

    return this.enrollments.client.enrollment.create({
      data: {
        referenceId,
        traineeProfileId: profile.id,
        packageId: pkg.id,
        branchId,
        licenseClass: dto.licenseClass ?? pkg.licenseClass,
        registrationChannel: RegistrationChannel.ONLINE,
        status: EnrollmentStatus.PENDING,
        createdById: userId,
      },
      include: {
        package: true,
        documents: true,
        traineeProfile: true,
      },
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
