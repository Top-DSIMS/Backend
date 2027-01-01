import { BadRequestException, NotFoundException } from '@nestjs/common';
import type {
  EnrollmentStatus,
  Prisma,
  PrismaClient,
} from '../../../../prisma/generated/client';

/** Root client or interactive-transaction client. */
type Db = PrismaClient | Prisma.TransactionClient;

/**
 * The canonical student identity is `User.id` (`traineeUserId` in every DTO and
 * foreign key). A user counts as a student only when a live `TraineeProfile`
 * points at it, so the id is always confirmed against the database here rather
 * than inferred from its format.
 */
export async function requireTrainee(
  db: Db,
  traineeUserId: string,
): Promise<{ id: string; userId: string }> {
  const trainee = await db.traineeProfile.findFirst({
    where: { userId: traineeUserId, deletedAt: null },
    select: { id: true, userId: true },
  });
  if (!trainee) {
    throw new NotFoundException(
      `Trainee profile for user ${traineeUserId} not found`,
    );
  }
  return trainee;
}

/** Confirms an enrollment exists and belongs to the given student. */
export async function requireTraineeEnrollment(
  db: Db,
  traineeProfileId: string,
  enrollmentId: string,
  statuses?: EnrollmentStatus[],
): Promise<{ id: string }> {
  const enrollment = await db.enrollment.findFirst({
    where: {
      id: enrollmentId,
      traineeProfileId,
      deletedAt: null,
      ...(statuses ? { status: { in: statuses } } : {}),
    },
    select: { id: true },
  });
  if (!enrollment) {
    throw new BadRequestException(
      `Enrollment ${enrollmentId} does not belong to this student`,
    );
  }
  return enrollment;
}
