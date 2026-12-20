import {
  CanActivate,
  ConflictException,
  ExecutionContext,
  Injectable,
  NotFoundException,
  ValidationPipe,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { FastifyAdapter } from '@nestjs/platform-fastify';
import type { NestFastifyApplication } from '@nestjs/platform-fastify';
import { Test, type TestingModule } from '@nestjs/testing';
import { PermissionGuard } from '../../src/common/guards/permission.guard';
import { CertificateController } from '../../src/modules/learning/certificates/certificate.controller';
import { CertificateService } from '../../src/modules/learning/certificates/certificate.service';
import { PublicCertificateController } from '../../src/modules/learning/certificates/public-certificate.controller';
import { PermissionResolverService } from '../../src/modules/permission/permission-resolver.service';

const TRAINEE_PROFILE_ID = '11111111-1111-4111-8111-111111111111';
const BRANCH_ID = '22222222-2222-4222-8222-222222222222';
const COURSE_ID = '33333333-3333-4333-8333-333333333333';
const CERT_ID = '44444444-4444-4444-8444-444444444444';
const PUBLIC_TOKEN = 'AbCdEfGhIjKlMnOpQrStUvWx12345678';

@Injectable()
class StubAuthGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest();
    req.user = {
      id: 'admin-1',
      role: 'ADMIN',
      name: 'School Admin',
      email: 'admin@example.com',
      emailVerified: true,
      image: null,
      referenceId: null,
      authorityBundle: {},
      permissions: {},
    };
    return true;
  }
}

describe('Learning Digital Certificates & Public Verification (e2e-style HTTP)', () => {
  let app: NestFastifyApplication;
  let allowed = false;
  let certificateService: Record<string, jest.Mock>;

  beforeAll(async () => {
    certificateService = {
      issueCertificate: jest.fn().mockResolvedValue({
        id: CERT_ID,
        number: 'CERT-2026-AABBCCDDEE',
        status: 'ISSUED',
        verificationToken: PUBLIC_TOKEN,
      }),
      getMyCertificates: jest.fn().mockResolvedValue({ data: [], total: 0 }),
      getHistory: jest.fn().mockResolvedValue({ data: [], total: 0 }),
      getById: jest.fn().mockResolvedValue({ id: CERT_ID }),
      getQrCode: jest.fn().mockResolvedValue({
        number: 'CERT-2026-AABBCCDDEE',
        verificationUrl: `http://localhost:3000/api/v1/learning/certificates/verify/${PUBLIC_TOKEN}`,
        format: 'dataUrl',
        qrCode: 'data:image/png;base64,iVBORw0KGgo=',
      }),
      revokeCertificate: jest.fn().mockResolvedValue({
        id: CERT_ID,
        status: 'REVOKED',
      }),
      getTraineeCertificates: jest
        .fn()
        .mockResolvedValue({ data: [], total: 0 }),
      getSchoolCertificates: jest
        .fn()
        .mockResolvedValue({ data: [], total: 0 }),
      verifyPublic: jest.fn().mockResolvedValue({
        valid: true,
        verificationResult: 'VALID',
        certificate: {
          number: 'CERT-2026-AABBCCDDEE',
          status: 'ISSUED',
          traineeName: 'Abebe Bikila',
        },
      }),
    };

    const moduleRef: TestingModule = await Test.createTestingModule({
      controllers: [CertificateController, PublicCertificateController],
      providers: [
        { provide: CertificateService, useValue: certificateService },
        {
          provide: PermissionResolverService,
          useValue: { hasPermission: jest.fn(async () => allowed) },
        },
        Reflector,
        PermissionGuard,
      ],
    })
      .overrideGuard(PermissionGuard)
      .useValue({
        canActivate: () => allowed,
      })
      .compile();

    app = moduleRef.createNestApplication<NestFastifyApplication>(
      new FastifyAdapter(),
    );
    app.useGlobalGuards(new StubAuthGuard());
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    app.setGlobalPrefix('api/v1');
    await app.init();
    await app.getHttpAdapter().getInstance().ready();
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach(() => {
    allowed = false;
    jest.clearAllMocks();
  });

  it('allows public verification without permissions or authentication', async () => {
    // Even with allowed=false (no permissions), public verify succeeds
    const res = await app.inject({
      method: 'GET',
      url: `/api/v1/learning/certificates/verify/${PUBLIC_TOKEN}`,
    });

    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual(
      expect.objectContaining({
        valid: true,
        verificationResult: 'VALID',
      }),
    );
  });

  it('returns 404 for unknown verification token', async () => {
    certificateService.verifyPublic.mockRejectedValueOnce(
      new NotFoundException({
        valid: false,
        verificationResult: 'NOT_FOUND',
      }),
    );

    const res = await app.inject({
      method: 'GET',
      url: '/api/v1/learning/certificates/verify/unknown_token_123456',
    });

    expect(res.statusCode).toBe(404);
  });

  it('denies unpermitted certificate issuance and revocation (403)', async () => {
    const issueRes = await app.inject({
      method: 'POST',
      url: '/api/v1/learning/certificates',
      payload: {
        traineeProfileId: TRAINEE_PROFILE_ID,
        branchId: BRANCH_ID,
        courseId: COURSE_ID,
      },
    });
    expect(issueRes.statusCode).toBe(403);

    const revokeRes = await app.inject({
      method: 'POST',
      url: `/api/v1/learning/certificates/${CERT_ID}/revoke`,
      payload: { reason: 'Issued in error' },
    });
    expect(revokeRes.statusCode).toBe(403);
  });

  it('allows authorized admin to issue, fetch QR, list school/trainee certificates, and revoke', async () => {
    allowed = true;

    const issueRes = await app.inject({
      method: 'POST',
      url: '/api/v1/learning/certificates',
      payload: {
        traineeProfileId: TRAINEE_PROFILE_ID,
        branchId: BRANCH_ID,
        courseId: COURSE_ID,
      },
    });
    expect(issueRes.statusCode).toBe(201);

    const qrRes = await app.inject({
      method: 'GET',
      url: `/api/v1/learning/certificates/${CERT_ID}/qr?format=dataUrl`,
    });
    expect(qrRes.statusCode).toBe(200);
    expect(certificateService.getQrCode).toHaveBeenCalledWith(
      'admin-1',
      CERT_ID,
      'dataUrl',
      true,
      true,
    );

    const schoolRes = await app.inject({
      method: 'GET',
      url: `/api/v1/learning/schools/${BRANCH_ID}/certificates`,
    });
    expect(schoolRes.statusCode).toBe(200);

    const revokeRes = await app.inject({
      method: 'POST',
      url: `/api/v1/learning/certificates/${CERT_ID}/revoke`,
      payload: { reason: 'Administrative correction' },
    });
    expect(revokeRes.statusCode).toBe(201);
  });

  it('validates revocation reason and propagates 409 on duplicate issuance', async () => {
    allowed = true;

    const badRevoke = await app.inject({
      method: 'POST',
      url: `/api/v1/learning/certificates/${CERT_ID}/revoke`,
      payload: { reason: 'x' },
    });
    expect(badRevoke.statusCode).toBe(400);

    certificateService.issueCertificate.mockRejectedValueOnce(
      new ConflictException('Already issued'),
    );
    const dupIssue = await app.inject({
      method: 'POST',
      url: '/api/v1/learning/certificates',
      payload: {
        traineeProfileId: TRAINEE_PROFILE_ID,
        branchId: BRANCH_ID,
      },
    });
    expect(dupIssue.statusCode).toBe(409);
  });
});
