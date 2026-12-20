import {
  CanActivate,
  ConflictException,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  ValidationPipe,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { FastifyAdapter } from '@nestjs/platform-fastify';
import type { NestFastifyApplication } from '@nestjs/platform-fastify';
import { Test, type TestingModule } from '@nestjs/testing';
import { PermissionGuard } from '../../src/common/guards/permission.guard';
import { ChecklistController } from '../../src/modules/learning/checklists/checklist.controller';
import { ChecklistService } from '../../src/modules/learning/checklists/checklist.service';
import { PracticalAssessmentController } from '../../src/modules/learning/practical-assessments/practical-assessment.controller';
import { PracticalAssessmentService } from '../../src/modules/learning/practical-assessments/practical-assessment.service';
import { PermissionResolverService } from '../../src/modules/permission/permission-resolver.service';

const CHECKLIST_ID = '11111111-1111-4111-8111-111111111111';
const SKILL_ID = '22222222-2222-4222-8222-222222222222';
const SESSION_ID = '33333333-3333-4333-8333-333333333333';
const TRAINEE_PROFILE_ID = '44444444-4444-4444-8444-444444444444';
const ASSESSMENT_ID = '55555555-5555-4555-8555-555555555555';

@Injectable()
class StubAuthGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest();
    req.user = {
      id: 'trainer-1',
      role: 'USER',
      name: 'Trainer User',
      email: 'trainer@example.com',
      emailVerified: true,
      image: null,
      referenceId: null,
      authorityBundle: {},
      permissions: {},
    };
    return true;
  }
}

describe('Learning Practical Driving Assessments (e2e-style HTTP)', () => {
  let app: NestFastifyApplication;
  let allowed = false;
  let authenticated = true;
  let checklistService: Record<string, jest.Mock>;
  let assessmentService: Record<string, jest.Mock>;

  beforeAll(async () => {
    checklistService = {
      create: jest.fn().mockResolvedValue({ id: CHECKLIST_ID }),
      list: jest.fn().mockResolvedValue({ data: [], total: 0 }),
      getByLicenseClass: jest
        .fn()
        .mockResolvedValue({ licenseClass: 'B', checklists: [] }),
      getById: jest.fn().mockResolvedValue({ id: CHECKLIST_ID }),
      update: jest.fn().mockResolvedValue({ id: CHECKLIST_ID }),
      addItem: jest.fn().mockResolvedValue({ id: SKILL_ID }),
      updateItem: jest.fn().mockResolvedValue({ id: SKILL_ID }),
      deactivateItem: jest
        .fn()
        .mockResolvedValue({ id: SKILL_ID, isActive: false }),
    };

    assessmentService = {
      createAssessment: jest
        .fn()
        .mockResolvedValue({ id: ASSESSMENT_ID, status: 'DRAFT' }),
      getMyHistory: jest.fn().mockResolvedValue({ data: [], total: 0 }),
      getById: jest.fn().mockResolvedValue({ id: ASSESSMENT_ID }),
      submitAssessment: jest.fn().mockResolvedValue({
        id: ASSESSMENT_ID,
        status: 'SUBMITTED',
        percentage: 100,
        passed: true,
      }),
      getResult: jest.fn().mockResolvedValue({
        id: ASSESSMENT_ID,
        status: 'SUBMITTED',
        percentage: 100,
      }),
      getTraineeHistory: jest.fn().mockResolvedValue({ data: [], total: 0 }),
    };

    const moduleRef: TestingModule = await Test.createTestingModule({
      controllers: [ChecklistController, PracticalAssessmentController],
      providers: [
        { provide: ChecklistService, useValue: checklistService },
        { provide: PracticalAssessmentService, useValue: assessmentService },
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
        canActivate: (ctx: ExecutionContext) => {
          const req = ctx.switchToHttp().getRequest();
          if (!authenticated) {
            return false;
          }
          if (!req.user) {
            req.user = {
              id: 'trainer-1',
              role: 'USER',
              permissions: {},
            };
          }
          return allowed;
        },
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
    authenticated = true;
    jest.clearAllMocks();
  });

  it('denies unpermitted checklist creation and assessment submission (403)', async () => {
    const resChecklist = await app.inject({
      method: 'POST',
      url: '/api/v1/learning/checklists',
      payload: { licenseClass: 'B', title: 'Class B' },
    });
    expect(resChecklist.statusCode).toBe(403);

    const resAssess = await app.inject({
      method: 'POST',
      url: '/api/v1/learning/practical-assessments',
      payload: {
        sessionId: SESSION_ID,
        traineeProfileId: TRAINEE_PROFILE_ID,
        checklistId: CHECKLIST_ID,
      },
    });
    expect(resAssess.statusCode).toBe(403);
  });

  it('rejects client-supplied score fields on assessment submission (400)', async () => {
    allowed = true;

    const res = await app.inject({
      method: 'POST',
      url: `/api/v1/learning/practical-assessments/${ASSESSMENT_ID}/submit`,
      payload: {
        evaluations: [{ skillId: SKILL_ID, score: 4 }],
        totalScore: 999,
        percentage: 100,
        passed: true,
      },
    });

    expect(res.statusCode).toBe(400);
    expect(assessmentService.submitAssessment).not.toHaveBeenCalled();
  });

  it('allows authorized trainer to create checklist, retrieve by license class, create and submit assessment', async () => {
    allowed = true;

    const createChk = await app.inject({
      method: 'POST',
      url: '/api/v1/learning/checklists',
      payload: {
        licenseClass: 'B',
        title: 'Class B Practical Checklist',
        items: [{ skillGroup: 'control', name: 'Mirror checks' }],
      },
    });
    expect(createChk.statusCode).toBe(201);

    const byClass = await app.inject({
      method: 'GET',
      url: `/api/v1/learning/checklists/by-license-class/B?traineeProfileId=${TRAINEE_PROFILE_ID}`,
    });
    expect(byClass.statusCode).toBe(200);
    expect(checklistService.getByLicenseClass).toHaveBeenCalledWith(
      'B',
      TRAINEE_PROFILE_ID,
    );

    const submitRes = await app.inject({
      method: 'POST',
      url: `/api/v1/learning/practical-assessments/${ASSESSMENT_ID}/submit`,
      payload: {
        evaluations: [{ skillId: SKILL_ID, score: 4 }],
        trainerFeedback: 'Well done',
      },
    });
    expect(submitRes.statusCode).toBe(201);
  });

  it('propagates 403 for unauthorized trainee access and 409 for already-submitted modification', async () => {
    allowed = true;
    assessmentService.getResult.mockRejectedValueOnce(
      new ForbiddenException('Not authorized'),
    );

    const forbiddenRes = await app.inject({
      method: 'GET',
      url: `/api/v1/learning/practical-assessments/${ASSESSMENT_ID}/result`,
    });
    expect(forbiddenRes.statusCode).toBe(403);

    assessmentService.submitAssessment.mockRejectedValueOnce(
      new ConflictException(
        'Submitted practical assessments cannot be modified',
      ),
    );
    const conflictRes = await app.inject({
      method: 'POST',
      url: `/api/v1/learning/practical-assessments/${ASSESSMENT_ID}/submit`,
      payload: {
        evaluations: [{ skillId: SKILL_ID, score: 4 }],
      },
    });
    expect(conflictRes.statusCode).toBe(409);
  });
});
