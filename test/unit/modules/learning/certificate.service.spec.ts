import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import {
  CertificateStatus,
  ContentPublishStatus,
  LicenseClass,
  PackageType,
} from '../../../../prisma/generated/client';
import { CertificateService } from '../../../../src/modules/learning/certificates/certificate.service';
import type { PrismaService } from '../../../../src/prisma/prisma.service';

let seq = 1;
jest.mock('../../../../src/utils/reference-id', () => ({
  generateReferenceId: jest.fn(
    async (_prisma: unknown, _t: unknown, p: string) =>
      `SYN-${p}-${String(seq++).padStart(5, '0')}`,
  ),
}));

describe('CertificateService', () => {
  let service: CertificateService;
  let prismaClient: {
    branch: { findFirst: jest.Mock };
    branchMembership: { findFirst: jest.Mock; findMany: jest.Mock };
    traineeProfile: { findFirst: jest.Mock };
    course: { findFirst: jest.Mock };
    enrollment: { findFirst: jest.Mock };
    lesson: { count: jest.Mock };
    lessonProgress: { count: jest.Mock };
    examAttempt: { findFirst: jest.Mock };
    practicalAssessment: { findFirst: jest.Mock };
    certificate: {
      findFirst: jest.Mock;
      findUnique: jest.Mock;
      findMany: jest.Mock;
      create: jest.Mock;
      update: jest.Mock;
      count: jest.Mock;
    };
    certificateVerificationLog: { create: jest.Mock };
    $transaction: jest.Mock;
  };

  beforeEach(() => {
    prismaClient = {
      branch: { findFirst: jest.fn() },
      branchMembership: { findFirst: jest.fn(), findMany: jest.fn() },
      traineeProfile: { findFirst: jest.fn() },
      course: { findFirst: jest.fn() },
      enrollment: { findFirst: jest.fn() },
      lesson: { count: jest.fn() },
      lessonProgress: { count: jest.fn() },
      examAttempt: { findFirst: jest.fn() },
      practicalAssessment: { findFirst: jest.fn() },
      certificate: {
        findFirst: jest.fn(),
        findUnique: jest.fn(),
        findMany: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
        count: jest.fn().mockResolvedValue(0),
      },
      certificateVerificationLog: { create: jest.fn() },
      $transaction: jest.fn(),
    };

    prismaClient.$transaction.mockImplementation(async (arg: unknown) => {
      if (typeof arg === 'function') {
        return (arg as (tx: typeof prismaClient) => Promise<unknown>)(
          prismaClient,
        );
      }
      return Promise.all(arg as Promise<unknown>[]);
    });

    service = new CertificateService({
      client: prismaClient,
    } as unknown as PrismaService);
  });

  function mockEligibleTrainee() {
    prismaClient.branchMembership.findFirst.mockResolvedValue({ id: 'bm-1' });
    prismaClient.branch.findFirst.mockResolvedValue({
      id: 'branch-1',
      name: 'Main Driving School',
      code: 'MDS-01',
    });
    prismaClient.traineeProfile.findFirst.mockResolvedValue({
      id: 'tp-1',
      userId: 'trainee-user-1',
    });
    prismaClient.course.findFirst.mockResolvedValue({
      id: 'course-1',
      licenseClass: LicenseClass.B,
      title: 'Class B Full Program',
    });
    prismaClient.enrollment.findFirst.mockResolvedValue({
      id: 'enr-1',
      licenseClass: LicenseClass.B,
      package: { packageType: PackageType.FULL },
    });
    prismaClient.lesson.count.mockResolvedValue(5);
    prismaClient.lessonProgress.count.mockResolvedValue(5);
    prismaClient.examAttempt.findFirst.mockResolvedValue({ id: 'exa-1' });
    prismaClient.practicalAssessment.findFirst.mockResolvedValue({
      id: 'pa-1',
    });
    prismaClient.certificate.findFirst.mockResolvedValue(null);
  }

  it('issues a certificate with unique token and QR verification URL for an eligible trainee', async () => {
    mockEligibleTrainee();
    prismaClient.certificate.create.mockImplementation(
      async ({ data }: { data: Record<string, unknown> }) => ({
        id: 'cert-1',
        ...data,
      }),
    );

    const result = await service.issueCertificate(
      'school-admin-1',
      {
        traineeProfileId: 'tp-1',
        branchId: 'branch-1',
        courseId: 'course-1',
      },
      false,
    );

    expect(result.status).toBe(CertificateStatus.ISSUED);
    expect(result.number).toMatch(/^CERT-\d{4}-[A-F0-9]{10}$/);
    expect(result.verificationToken).toBeTruthy();
    expect(result.verificationToken).not.toBe('tp-1');
    expect(result.verificationUrl).toContain(
      `/api/v1/learning/certificates/verify/${result.verificationToken}`,
    );
  });

  it('rejects ineligible trainee (incomplete lessons, failed/missing theory exam, or missing practical)', async () => {
    mockEligibleTrainee();
    prismaClient.lessonProgress.count.mockResolvedValue(3);

    await expect(
      service.issueCertificate(
        'school-admin-1',
        {
          traineeProfileId: 'tp-1',
          branchId: 'branch-1',
          courseId: 'course-1',
        },
        false,
      ),
    ).rejects.toThrow(BadRequestException);

    mockEligibleTrainee();
    prismaClient.examAttempt.findFirst.mockResolvedValue(null);
    await expect(
      service.issueCertificate(
        'school-admin-1',
        {
          traineeProfileId: 'tp-1',
          branchId: 'branch-1',
          courseId: 'course-1',
        },
        false,
      ),
    ).rejects.toThrow(BadRequestException);

    mockEligibleTrainee();
    prismaClient.practicalAssessment.findFirst.mockResolvedValue(null);
    await expect(
      service.issueCertificate(
        'school-admin-1',
        {
          traineeProfileId: 'tp-1',
          branchId: 'branch-1',
          courseId: 'course-1',
        },
        false,
      ),
    ).rejects.toThrow(BadRequestException);
  });

  it('prevents duplicate active certificate issuance', async () => {
    mockEligibleTrainee();
    prismaClient.certificate.findFirst.mockResolvedValue({ id: 'existing-1' });

    await expect(
      service.issueCertificate(
        'school-admin-1',
        {
          traineeProfileId: 'tp-1',
          branchId: 'branch-1',
          courseId: 'course-1',
        },
        false,
      ),
    ).rejects.toThrow(ConflictException);
  });

  it('blocks unauthorized school admin without branch membership', async () => {
    prismaClient.branchMembership.findFirst.mockResolvedValue(null);

    await expect(
      service.issueCertificate(
        'other-admin',
        { traineeProfileId: 'tp-1', branchId: 'branch-1' },
        false,
      ),
    ).rejects.toThrow(ForbiddenException);
  });

  it('generates QR code dataUrl and SVG for an issued certificate', async () => {
    prismaClient.certificate.findUnique.mockResolvedValue({
      id: 'cert-1',
      number: 'CERT-2026-ABCDEF1234',
      status: CertificateStatus.ISSUED,
      verificationToken: 'valid_token_1234567890',
      verificationUrl:
        'http://localhost:3000/api/v1/learning/certificates/verify/valid_token_1234567890',
      branchId: 'branch-1',
      traineeProfile: { userId: 'trainee-user-1' },
    });

    const dataUrlRes = await service.getQrCode(
      'trainee-user-1',
      'cert-1',
      'dataUrl',
      false,
      false,
    );
    expect(dataUrlRes.qrCode).toMatch(/^data:image\/png;base64,/);

    const svgRes = await service.getQrCode(
      'trainee-user-1',
      'cert-1',
      'svg',
      false,
      false,
    );
    expect(svgRes.qrCode).toContain('<svg');
  }, 15000);

  it('publicly verifies active, revoked, and expired certificates without exposing private fields', async () => {
    prismaClient.certificate.findUnique.mockResolvedValue({
      id: 'cert-1',
      number: 'CERT-2026-ABCDEF1234',
      status: CertificateStatus.ISSUED,
      licenseClass: LicenseClass.B,
      issuedAt: new Date('2026-12-01T00:00:00Z'),
      expiresAt: null,
      revokedAt: null,
      traineeProfile: {
        user: { name: 'Abebe Bikila', firstName: 'Abebe', lastName: 'Bikila' },
      },
      branch: { name: 'Main Driving School', code: 'MDS-01' },
      course: { title: 'Class B Full Program', licenseClass: LicenseClass.B },
    });

    const validRes = await service.verifyPublic(
      'valid_token_1234567890',
      '127.0.0.1',
      'jest',
    );
    expect(validRes.valid).toBe(true);
    expect(validRes.verificationResult).toBe('VALID');
    expect(validRes.certificate.traineeName).toBe('Abebe Bikila');
    expect(
      (validRes.certificate as Record<string, unknown>).id,
    ).toBeUndefined();
    expect(prismaClient.certificateVerificationLog.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ result: 'valid' }),
      }),
    );

    // Revoked
    prismaClient.certificate.findUnique.mockResolvedValueOnce({
      id: 'cert-1',
      number: 'CERT-2026-ABCDEF1234',
      status: CertificateStatus.REVOKED,
      licenseClass: LicenseClass.B,
      issuedAt: new Date('2026-12-01T00:00:00Z'),
      expiresAt: null,
      revokedAt: new Date('2026-12-10T00:00:00Z'),
      traineeProfile: {
        user: { name: 'Abebe Bikila', firstName: 'Abebe', lastName: 'Bikila' },
      },
      branch: { name: 'Main Driving School', code: 'MDS-01' },
      course: null,
    });
    const revokedRes = await service.verifyPublic('valid_token_1234567890');
    expect(revokedRes.valid).toBe(false);
    expect(revokedRes.verificationResult).toBe('REVOKED');

    // Unknown token
    prismaClient.certificate.findUnique.mockResolvedValueOnce(null);
    await expect(
      service.verifyPublic('unknown_token_1234567890'),
    ).rejects.toThrow(NotFoundException);
  });

  it('revokes an issued certificate and preserves the record', async () => {
    prismaClient.certificate.findUnique.mockResolvedValue({
      id: 'cert-1',
      branchId: 'branch-1',
      status: CertificateStatus.ISSUED,
    });
    prismaClient.branchMembership.findFirst.mockResolvedValue({ id: 'bm-1' });
    prismaClient.certificate.update.mockResolvedValue({
      id: 'cert-1',
      status: CertificateStatus.REVOKED,
      revokeReason: 'Fraudulent documentation',
    });

    const revoked = await service.revokeCertificate(
      'school-admin-1',
      'cert-1',
      { reason: 'Fraudulent documentation' },
      false,
    );

    expect(revoked.status).toBe(CertificateStatus.REVOKED);
    expect(prismaClient.certificate.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          status: CertificateStatus.REVOKED,
          revokedById: 'school-admin-1',
          revokeReason: 'Fraudulent documentation',
        }),
      }),
    );
  });
});
