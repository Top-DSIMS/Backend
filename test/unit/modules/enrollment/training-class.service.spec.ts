import { BadRequestException } from '@nestjs/common';
import {
  EnrollmentStatus,
  LicenseCategory,
  TrainingClassStatus,
} from '../../../../prisma/generated/client';
import { TrainingClassService } from '../../../../src/modules/enrollment/classes/training-class.service';

describe('TrainingClassService', () => {
  it('rejects assigning the 26th student', async () => {
    const prisma = {
      client: {
        trainingClass: {
          findFirst: jest.fn().mockResolvedValue({
            id: 'cls-1',
            status: TrainingClassStatus.FORMING,
            licenseCategory: LicenseCategory.AUTO,
            branchId: 'br-1',
            capacity: 25,
          }),
        },
        trainingClassMember: {
          count: jest.fn().mockResolvedValue(25),
        },
      },
    };
    const enrollments = {
      findEnrollmentById: jest.fn().mockResolvedValue({
        id: 'enr-26',
        status: EnrollmentStatus.WAITING_FOR_CLASS,
        licenseCategory: LicenseCategory.AUTO,
        branchId: 'br-1',
        classMembership: null,
      }),
    };
    const service = new TrainingClassService(
      prisma as never,
      enrollments as never,
    );

    await expect(
      service.assign('reg-1', 'cls-1', { enrollmentId: 'enr-26' }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });
});
