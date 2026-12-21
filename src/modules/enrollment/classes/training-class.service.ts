import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  EnrollmentStatus,
  LicenseCategory,
  TrainingClassStatus,
} from '../../../../prisma/generated/client';
import { PrismaService } from '../../../prisma/prisma.service';
import { generateReferenceId } from '../../../utils/reference-id';
import { TRAINING_CLASS_CAPACITY } from '../shared/enrollment.constants';
import { classHasCapacity } from '../shared/enrollment.rules';
import { EnrollmentRepository } from '../shared/enrollment.repository';
import { AssignClassMemberDto } from './dto/assign-class-member.dto';
import { CreateTrainingClassDto } from './dto/create-training-class.dto';

@Injectable()
export class TrainingClassService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly enrollments: EnrollmentRepository,
  ) {}

  async create(actorUserId: string, dto: CreateTrainingClassDto) {
    const branch = await this.prisma.client.branch.findFirst({
      where: { id: dto.branchId, isActive: true, deletedAt: null },
    });
    if (!branch) throw new BadRequestException('Invalid branch');

    const capacity = dto.capacity ?? TRAINING_CLASS_CAPACITY;
    if (capacity > TRAINING_CLASS_CAPACITY) {
      throw new BadRequestException(
        `Class capacity cannot exceed ${TRAINING_CLASS_CAPACITY}`,
      );
    }

    const referenceId = await generateReferenceId(
      this.prisma.client,
      'trainingClass',
      'CLS',
    );

    return this.prisma.client.trainingClass.create({
      data: {
        referenceId,
        branchId: dto.branchId,
        licenseCategory: dto.licenseCategory,
        name: dto.name,
        capacity,
        createdById: actorUserId,
      },
      include: { members: true, branch: true },
    });
  }

  list(params: {
    branchId?: string;
    licenseCategory?: LicenseCategory;
    status?: TrainingClassStatus;
  }) {
    return this.prisma.client.trainingClass.findMany({
      where: {
        deletedAt: null,
        ...(params.branchId ? { branchId: params.branchId } : {}),
        ...(params.licenseCategory
          ? { licenseCategory: params.licenseCategory }
          : {}),
        ...(params.status ? { status: params.status } : {}),
      },
      include: {
        members: { include: { enrollment: true } },
        branch: { select: { id: true, name: true, code: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async assign(
    actorUserId: string,
    classId: string,
    dto: AssignClassMemberDto,
  ) {
    const trainingClass = await this.requireFormingClass(classId);
    const enrollment = await this.enrollments.findEnrollmentById(
      dto.enrollmentId,
    );
    if (!enrollment) throw new NotFoundException('Enrollment not found');
    if (enrollment.status !== EnrollmentStatus.WAITING_FOR_CLASS) {
      throw new BadRequestException(
        'Only students waiting for class formation can be assigned',
      );
    }
    if (enrollment.licenseCategory !== trainingClass.licenseCategory) {
      throw new BadRequestException(
        'Enrollment license category does not match the class',
      );
    }
    if (enrollment.branchId && enrollment.branchId !== trainingClass.branchId) {
      throw new BadRequestException(
        'Enrollment branch does not match the class',
      );
    }
    if (enrollment.classMembership) {
      throw new BadRequestException(
        'Enrollment is already assigned to a class',
      );
    }

    const memberCount = await this.prisma.client.trainingClassMember.count({
      where: { trainingClassId: classId },
    });
    if (!classHasCapacity(memberCount, trainingClass.capacity)) {
      throw new BadRequestException(
        `Class is full (maximum ${trainingClass.capacity} students)`,
      );
    }

    await this.prisma.client.trainingClassMember.create({
      data: {
        trainingClassId: classId,
        enrollmentId: enrollment.id,
      },
    });

    return this.prisma.client.trainingClass.findUniqueOrThrow({
      where: { id: classId },
      include: { members: { include: { enrollment: true } } },
    });
  }

  async removeMember(classId: string, enrollmentId: string) {
    await this.requireFormingClass(classId);
    const member = await this.prisma.client.trainingClassMember.findFirst({
      where: { trainingClassId: classId, enrollmentId },
    });
    if (!member) throw new NotFoundException('Class member not found');
    await this.prisma.client.trainingClassMember.delete({
      where: { id: member.id },
    });
    return { removed: true };
  }

  async start(actorUserId: string, classId: string) {
    const trainingClass = await this.requireFormingClass(classId);
    const members = await this.prisma.client.trainingClassMember.findMany({
      where: { trainingClassId: classId },
      include: { enrollment: true },
    });
    if (members.length === 0) {
      throw new BadRequestException('Cannot start a class with no students');
    }

    await this.prisma.client.$transaction(async (tx) => {
      await tx.trainingClass.update({
        where: { id: classId },
        data: {
          status: TrainingClassStatus.STARTED,
          startedAt: new Date(),
        },
      });
      for (const member of members) {
        if (member.enrollment.status !== EnrollmentStatus.WAITING_FOR_CLASS) {
          continue;
        }
        await tx.enrollment.update({
          where: { id: member.enrollmentId },
          data: { status: EnrollmentStatus.ENROLLED },
        });
        await tx.enrollmentStatusHistory.create({
          data: {
            enrollmentId: member.enrollmentId,
            fromStatus: EnrollmentStatus.WAITING_FOR_CLASS,
            toStatus: EnrollmentStatus.ENROLLED,
            actorUserId,
            reason: `Class ${trainingClass.referenceId} started`,
          },
        });
      }
    });

    return this.prisma.client.trainingClass.findUniqueOrThrow({
      where: { id: classId },
      include: { members: { include: { enrollment: true } } },
    });
  }

  private async requireFormingClass(classId: string) {
    const trainingClass = await this.prisma.client.trainingClass.findFirst({
      where: { id: classId, deletedAt: null },
    });
    if (!trainingClass) throw new NotFoundException('Training class not found');
    if (trainingClass.status !== TrainingClassStatus.FORMING) {
      throw new BadRequestException('Class is no longer forming');
    }
    return trainingClass;
  }
}
