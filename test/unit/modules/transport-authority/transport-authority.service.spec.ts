import { NotFoundException } from '@nestjs/common';
import {
  LicenseCategory,
  LicenseClass,
  NationalExamResultStatus,
  TransportAuthoritySubmissionStatus,
} from '../../../../prisma/generated/client';
import { PrismaService } from '../../../../src/prisma/prisma.service';
import { TransportAuthorityRepository } from '../../../../src/modules/transport-authority/transport-authority.repository';
import { TransportAuthorityService } from '../../../../src/modules/transport-authority/transport-authority.service';
import { CreateTransportAuthoritySubmissionDto } from '../../../../src/modules/transport-authority/dto/create-transport-authority-submission.dto';
import { UpdateTransportAuthoritySubmissionDto } from '../../../../src/modules/transport-authority/dto/update-transport-authority-submission.dto';
import { UpdateSubmissionStudentDto } from '../../../../src/modules/transport-authority/dto/update-submission-student.dto';

jest.mock('../../../../src/utils/reference-id', () => ({
  generateReferenceId: jest.fn().mockResolvedValue('SYN-TAS-00001'),
}));

describe('TransportAuthorityService', () => {
  const repo = {
    createSubmission: jest.fn(),
    findSubmissionById: jest.fn(),
    findSubmissions: jest.fn(),
    updateSubmission: jest.fn(),
    deleteSubmission: jest.fn(),
    findStudentById: jest.fn(),
    updateStudent: jest.fn(),
    findQualifiedStudents: jest.fn(),
  };

  const prismaClient = {
    enrollment: {
      findMany: jest.fn(),
      update: jest.fn(),
      findUnique: jest.fn(),
    },
  };

  const buildService = () =>
    new TransportAuthorityService(
      { client: prismaClient } as unknown as PrismaService,
      repo as unknown as TransportAuthorityRepository,
    );

  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('listQualifiedStudents', () => {
    it('maps enrollment, trainee and user fields', async () => {
      repo.findQualifiedStudents.mockResolvedValue([
        {
          id: 'enr-1',
          referenceId: 'SYN-ENR-00001',
          traineeProfileId: 'tp-1',
          licenseClass: LicenseClass.B,
          licenseCategory: LicenseCategory.AUTO,
          status: 'TRAINING_COMPLETED',
          branchId: 'br-1',
          branch: { id: 'br-1', name: 'HQ', code: 'HQ' },
          theoryCompletedAt: new Date('2026-05-01T00:00:00.000Z'),
          nationalExamResult: 'PENDING',
          nationalExamAt: null,
          nationalExamScore: null,
          traineeProfile: {
            nationalId: 'NID-9',
            dateOfBirth: new Date('1999-01-01T00:00:00.000Z'),
            user: {
              firstName: 'Abebe',
              lastName: 'Kebede',
              email: 'abebe@example.com',
              phoneNumber: '+251900000000',
            },
          },
        },
      ]);

      const result = await buildService().listQualifiedStudents('br-1');

      expect(repo.findQualifiedStudents).toHaveBeenCalledWith('br-1');
      expect(result).toEqual([
        {
          enrollmentId: 'enr-1',
          referenceId: 'SYN-ENR-00001',
          traineeProfileId: 'tp-1',
          studentName: 'Abebe Kebede',
          email: 'abebe@example.com',
          phoneNumber: '+251900000000',
          licenseClass: LicenseClass.B,
          licenseCategory: LicenseCategory.AUTO,
          status: 'TRAINING_COMPLETED',
          branchId: 'br-1',
          branch: { id: 'br-1', name: 'HQ', code: 'HQ' },
          nationalId: 'NID-9',
          dateOfBirth: new Date('1999-01-01T00:00:00.000Z'),
          trainingCompletedAt: new Date('2026-05-01T00:00:00.000Z'),
          nationalExamResult: 'PENDING',
          nationalExamAt: null,
          nationalExamScore: null,
        },
      ]);
    });
  });

  describe('createSubmission', () => {
    it('creates a draft submission without students when no enrollmentIds', async () => {
      repo.createSubmission.mockResolvedValue({ id: 'sub-1' });
      const dto = {
        authorityName: 'Transport Authority',
      } as CreateTransportAuthoritySubmissionDto;

      await buildService().createSubmission(dto, 'user-1');

      expect(prismaClient.enrollment.findMany).not.toHaveBeenCalled();
      expect(repo.createSubmission).toHaveBeenCalledWith({
        referenceId: 'SYN-TAS-00001',
        branchId: null,
        submittedById: 'user-1',
        authorityName: 'Transport Authority',
        authorityEmail: null,
        notes: null,
        status: TransportAuthoritySubmissionStatus.DRAFT,
        students: undefined,
      });
    });

    it('builds student rows from the selected enrollments', async () => {
      repo.createSubmission.mockResolvedValue({ id: 'sub-1' });
      prismaClient.enrollment.findMany.mockResolvedValue([
        {
          id: 'enr-1',
          referenceId: 'SYN-ENR-00001',
          traineeProfileId: 'tp-1',
          licenseClass: LicenseClass.C,
          licenseCategory: LicenseCategory.HEZEB_ANDE,
          status: 'ELIGIBLE_FOR_NATIONAL_EXAM',
          theoryCompletedAt: new Date('2026-06-01T00:00:00.000Z'),
          traineeProfile: {
            nationalId: 'NID-1',
            dateOfBirth: new Date('2000-01-01T00:00:00.000Z'),
            user: {
              firstName: 'Sara',
              lastName: 'Bekele',
              phoneNumber: '+251911111111',
              email: 'sara@example.com',
            },
          },
        },
      ]);
      const dto = {
        branchId: 'br-1',
        enrollmentIds: ['enr-1'],
      } as CreateTransportAuthoritySubmissionDto;

      await buildService().createSubmission(dto);

      expect(prismaClient.enrollment.findMany).toHaveBeenCalledWith({
        where: {
          id: { in: ['enr-1'] },
          deletedAt: null,
          status: 'ELIGIBLE_FOR_NATIONAL_EXAM',
        },
        include: {
          traineeProfile: { include: { user: true } },
          statusHistory: {
            where: { toStatus: 'TRAINING_COMPLETED' },
            orderBy: { createdAt: 'desc' },
            take: 1,
          },
        },
      });
      expect(repo.createSubmission).toHaveBeenCalledWith(
        expect.objectContaining({
          branchId: 'br-1',
          submittedById: null,
          students: {
            create: [
              {
                enrollmentId: 'enr-1',
                traineeProfileId: 'tp-1',
                fullName: 'Sara Bekele',
                registrationNumber: 'SYN-ENR-00001',
                licenseClass: LicenseClass.C,
                licenseCategory: LicenseCategory.HEZEB_ANDE,
                nationalId: 'NID-1',
                dateOfBirth: new Date('2000-01-01T00:00:00.000Z'),
                phoneNumber: '+251911111111',
                email: 'sara@example.com',
                trainingCompletedAt: new Date('2026-06-01T00:00:00.000Z'),
              },
            ],
          },
        }),
      );
    });
  });

  describe('findSubmissions', () => {
    it('computes the page from limit and offset', async () => {
      repo.findSubmissions.mockResolvedValue({ data: [], total: 0 });

      const result = await buildService().findSubmissions({
        limit: 10,
        offset: 20,
      });

      expect(result).toEqual({
        data: [],
        total: 0,
        limit: 10,
        offset: 20,
        page: 3,
      });
    });
  });

  describe('updateSubmission', () => {
    it('throws when the submission does not exist', async () => {
      repo.findSubmissionById.mockResolvedValue(null);

      await expect(
        buildService().updateSubmission(
          'missing',
          {} as UpdateTransportAuthoritySubmissionDto,
        ),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(repo.updateSubmission).not.toHaveBeenCalled();
    });

    it('updates status, authority and notes', async () => {
      repo.findSubmissionById.mockResolvedValue({ id: 'sub-1' });
      repo.updateSubmission.mockResolvedValue({ id: 'sub-1' });

      await buildService().updateSubmission('sub-1', {
        status: TransportAuthoritySubmissionStatus.SUBMITTED,
        notes: 'Sent to authority',
      } as UpdateTransportAuthoritySubmissionDto);

      expect(repo.updateSubmission).toHaveBeenCalledWith('sub-1', {
        status: TransportAuthoritySubmissionStatus.SUBMITTED,
        authorityName: undefined,
        authorityEmail: undefined,
        notes: 'Sent to authority',
      });
    });
  });

  describe('deleteSubmission', () => {
    it('throws when the submission does not exist', async () => {
      repo.findSubmissionById.mockResolvedValue(null);

      await expect(
        buildService().deleteSubmission('missing'),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(repo.deleteSubmission).not.toHaveBeenCalled();
    });

    it('deletes an existing submission', async () => {
      repo.findSubmissionById.mockResolvedValue({ id: 'sub-1' });
      repo.deleteSubmission.mockResolvedValue({ id: 'sub-1' });

      await buildService().deleteSubmission('sub-1');

      expect(repo.deleteSubmission).toHaveBeenCalledWith('sub-1');
    });
  });

  describe('updateStudent', () => {
    it('rejects a student that belongs to another submission', async () => {
      repo.findStudentById.mockResolvedValue({
        id: 'student-1',
        submissionId: 'sub-2',
      });

      await expect(
        buildService().updateStudent('sub-1', 'student-1', {
          examResult: NationalExamResultStatus.PASSED,
        } as UpdateSubmissionStudentDto),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(repo.updateStudent).not.toHaveBeenCalled();
    });

    it('rejects a student that does not exist', async () => {
      repo.findStudentById.mockResolvedValue(null);

      await expect(
        buildService().updateStudent(
          'sub-1',
          'missing',
          {} as UpdateSubmissionStudentDto,
        ),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(repo.updateStudent).not.toHaveBeenCalled();
    });

    it('updates exam result, score, date and notes for the right student', async () => {
      repo.findStudentById.mockResolvedValue({
        id: 'student-1',
        submissionId: 'sub-1',
        enrollmentId: 'enr-1',
      });
      repo.updateStudent.mockResolvedValue({ id: 'student-1' });
      prismaClient.enrollment.update.mockResolvedValue({ id: 'enr-1' });
      prismaClient.enrollment.findUnique.mockResolvedValue({
        id: 'enr-1',
        traineeProfile: { userId: 'user-1' },
      });

      await buildService().updateStudent('sub-1', 'student-1', {
        examResult: NationalExamResultStatus.PASSED,
        examScore: 88,
        examDate: '2026-07-01T00:00:00.000Z',
        notes: 'Passed first attempt',
      } as UpdateSubmissionStudentDto);

      expect(repo.updateStudent).toHaveBeenCalledWith('student-1', {
        examResult: NationalExamResultStatus.PASSED,
        examScore: 88,
        examDate: new Date('2026-07-01T00:00:00.000Z'),
        notes: 'Passed first attempt',
      });
    });
  });

  describe('exportSubmission', () => {
    it('throws when the submission does not exist', async () => {
      repo.findSubmissionById.mockResolvedValue(null);

      await expect(
        buildService().exportSubmission('missing'),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('returns the submission header and student rows', async () => {
      repo.findSubmissionById.mockResolvedValue({
        referenceId: 'SYN-TAS-00001',
        submissionDate: new Date('2026-07-02T00:00:00.000Z'),
        status: TransportAuthoritySubmissionStatus.SUBMITTED,
        authorityName: 'Transport Authority',
        authorityEmail: 'authority@example.com',
        students: [
          {
            fullName: 'Sara Bekele',
            registrationNumber: 'SYN-ENR-00001',
            licenseClass: LicenseClass.C,
            nationalId: 'NID-1',
            dateOfBirth: new Date('2000-01-01T00:00:00.000Z'),
            phoneNumber: '+251911111111',
            email: 'sara@example.com',
            trainingCompletedAt: null,
            examDate: null,
            examResult: NationalExamResultStatus.PENDING,
            examScore: null,
          },
        ],
      });

      const result = await buildService().exportSubmission('sub-1');

      expect(result.submission).toEqual({
        referenceId: 'SYN-TAS-00001',
        submissionDate: new Date('2026-07-02T00:00:00.000Z'),
        status: TransportAuthoritySubmissionStatus.SUBMITTED,
        authorityName: 'Transport Authority',
        authorityEmail: 'authority@example.com',
      });
      expect(result.students).toHaveLength(1);
      expect(result.students[0]).toMatchObject({
        fullName: 'Sara Bekele',
        examResult: NationalExamResultStatus.PENDING,
      });
    });
  });
});
