import { BadRequestException } from '@nestjs/common';
import { EnrollmentStatus } from '../../../../prisma/generated/client';
import { EnrollmentStatusService } from '../../../../src/modules/enrollment/history/enrollment-status.service';

describe('EnrollmentStatusService', () => {
  it('writes status history on a valid registrar transition', async () => {
    const prisma = {
      client: {
        enrollment: {
          update: jest.fn().mockResolvedValue({
            id: 'enr-1',
            status: EnrollmentStatus.IN_TRAINING,
          }),
        },
        enrollmentStatusHistory: { findMany: jest.fn() },
      },
    };
    const enrollments = {
      findEnrollmentById: jest.fn().mockResolvedValue({
        id: 'enr-1',
        status: EnrollmentStatus.ENROLLED,
        traineeProfile: { userId: 'u1' },
      }),
      recordStatusChange: jest.fn().mockResolvedValue({}),
    };
    const activation = { isFullyPaid: jest.fn() };
    const service = new EnrollmentStatusService(
      prisma as never,
      enrollments as never,
      activation as never,
    );

    await service.patchStatus('reg-1', 'enr-1', {
      status: EnrollmentStatus.IN_TRAINING,
      reason: 'Practical started',
    });

    expect(enrollments.recordStatusChange).toHaveBeenCalledWith(
      expect.objectContaining({
        enrollmentId: 'enr-1',
        fromStatus: EnrollmentStatus.ENROLLED,
        toStatus: EnrollmentStatus.IN_TRAINING,
        actorUserId: 'reg-1',
      }),
    );
  });

  it('rejects skipping from enrolled to eligible', async () => {
    const service = new EnrollmentStatusService(
      { client: {} } as never,
      {
        findEnrollmentById: jest.fn().mockResolvedValue({
          id: 'enr-1',
          status: EnrollmentStatus.ENROLLED,
        }),
      } as never,
      { isFullyPaid: jest.fn() } as never,
    );

    await expect(
      service.patchStatus('reg-1', 'enr-1', {
        status: EnrollmentStatus.ELIGIBLE_FOR_NATIONAL_EXAM,
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });
});
