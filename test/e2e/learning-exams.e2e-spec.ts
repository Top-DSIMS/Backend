import {
  CanActivate,
  ExecutionContext,
  Injectable,
  ValidationPipe,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { FastifyAdapter } from '@nestjs/platform-fastify';
import type { NestFastifyApplication } from '@nestjs/platform-fastify';
import { Test, type TestingModule } from '@nestjs/testing';
import { PermissionGuard } from '../../src/common/guards/permission.guard';
import { ExamAttemptController } from '../../src/modules/learning/exams/exam-attempt.controller';
import { ExamAttemptService } from '../../src/modules/learning/exams/exam-attempt.service';
import { ExamController } from '../../src/modules/learning/exams/exam.controller';
import { ExamService } from '../../src/modules/learning/exams/exam.service';
import { QuestionController } from '../../src/modules/learning/questions/question.controller';
import { QuestionService } from '../../src/modules/learning/questions/question.service';
import { PermissionResolverService } from '../../src/modules/permission/permission-resolver.service';

const EXAM_ID = '11111111-1111-4111-8111-111111111111';
const ATTEMPT_ID = '22222222-2222-4222-8222-222222222222';
const QUESTION_ID = '33333333-3333-4333-8333-333333333333';
const OPTION_ID = '44444444-4444-4444-8444-444444444444';

@Injectable()
class StubAuthGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest();
    req.user = {
      id: 'user-1',
      role: 'USER',
      name: 'E2E User',
      email: 'e2e@example.com',
      emailVerified: true,
      image: null,
      referenceId: null,
      authorityBundle: {},
      permissions: {},
    };
    return true;
  }
}

describe('Learning Mock Exams (e2e-style HTTP)', () => {
  let app: NestFastifyApplication;
  let allowed = false;
  let questionService: Record<string, jest.Mock>;
  let examService: Record<string, jest.Mock>;
  let attemptService: Record<string, jest.Mock>;

  beforeAll(async () => {
    questionService = {
      create: jest.fn().mockResolvedValue({ id: QUESTION_ID }),
      list: jest.fn().mockResolvedValue({ data: [], total: 0 }),
      getById: jest.fn().mockResolvedValue({ id: QUESTION_ID }),
      update: jest.fn(),
      deactivate: jest.fn(),
    };
    examService = {
      create: jest.fn().mockResolvedValue({ id: EXAM_ID }),
      list: jest.fn().mockResolvedValue({ data: [], total: 0 }),
      getById: jest.fn().mockResolvedValue({ id: EXAM_ID }),
      update: jest.fn(),
      publish: jest
        .fn()
        .mockResolvedValue({ id: EXAM_ID, status: 'PUBLISHED' }),
      unpublish: jest.fn(),
    };
    attemptService = {
      startAttempt: jest
        .fn()
        .mockResolvedValue({ id: ATTEMPT_ID, status: 'IN_PROGRESS' }),
      getActiveAttempt: jest
        .fn()
        .mockResolvedValue({ id: ATTEMPT_ID, status: 'IN_PROGRESS' }),
      getMyHistory: jest.fn().mockResolvedValue({ data: [], total: 0 }),
      getAttemptById: jest.fn().mockResolvedValue({ id: ATTEMPT_ID }),
      submitAttempt: jest
        .fn()
        .mockResolvedValue({ id: ATTEMPT_ID, status: 'SCORED', score: 100 }),
      getResult: jest
        .fn()
        .mockResolvedValue({ id: ATTEMPT_ID, status: 'SCORED', score: 100 }),
      getTraineeHistory: jest.fn().mockResolvedValue({ data: [], total: 0 }),
    };

    const moduleRef: TestingModule = await Test.createTestingModule({
      controllers: [QuestionController, ExamController, ExamAttemptController],
      providers: [
        PermissionGuard,
        Reflector,
        { provide: QuestionService, useValue: questionService },
        { provide: ExamService, useValue: examService },
        { provide: ExamAttemptService, useValue: attemptService },
        {
          provide: PermissionResolverService,
          useValue: {
            checkAccess: jest.fn(async () => allowed),
          },
        },
      ],
    }).compile();

    app = moduleRef.createNestApplication(
      new FastifyAdapter({ logger: false }),
    );
    app.setGlobalPrefix('api/v1');
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
        transformOptions: { enableImplicitConversion: true },
      }),
    );
    app.useGlobalGuards(new StubAuthGuard());
    await app.init();
  });

  beforeEach(() => {
    allowed = false;
    jest.clearAllMocks();
  });

  afterAll(async () => {
    await app?.close();
  });

  it('denies creating questions without permission', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/v1/learning/questions',
      payload: {
        topic: 'Signs',
        prompt: 'Stop sign?',
        options: [
          { optionKey: 'A', text: 'Stop', isCorrect: true },
          { optionKey: 'B', text: 'Go', isCorrect: false },
        ],
      },
    });
    expect(res.statusCode).toBe(403);
    expect(questionService.create).not.toHaveBeenCalled();
  });

  it('denies starting an exam attempt without permission', async () => {
    const res = await app.inject({
      method: 'POST',
      url: `/api/v1/learning/exams/${EXAM_ID}/attempts`,
    });
    expect(res.statusCode).toBe(403);
    expect(attemptService.startAttempt).not.toHaveBeenCalled();
  });

  it('starts an exam attempt for an authorized trainee', async () => {
    allowed = true;
    const res = await app.inject({
      method: 'POST',
      url: `/api/v1/learning/exams/${EXAM_ID}/attempts`,
    });
    expect(res.statusCode).toBe(201);
    expect(attemptService.startAttempt).toHaveBeenCalledWith('user-1', EXAM_ID);
  });

  it('routes GET /learning/exam-attempts/me to history instead of :attemptId', async () => {
    allowed = true;
    const res = await app.inject({
      method: 'GET',
      url: '/api/v1/learning/exam-attempts/me',
    });
    expect(res.statusCode).toBe(200);
    expect(attemptService.getMyHistory).toHaveBeenCalledTimes(1);
    expect(attemptService.getAttemptById).not.toHaveBeenCalled();
  });

  it('rejects empty answers submission with 400', async () => {
    allowed = true;
    const res = await app.inject({
      method: 'POST',
      url: `/api/v1/learning/exam-attempts/${ATTEMPT_ID}/submit`,
      payload: { answers: [] },
    });
    expect(res.statusCode).toBe(400);
    expect(attemptService.submitAttempt).not.toHaveBeenCalled();
  });

  it('rejects client-supplied score or isCorrect fields with 400', async () => {
    allowed = true;
    const res = await app.inject({
      method: 'POST',
      url: `/api/v1/learning/exam-attempts/${ATTEMPT_ID}/submit`,
      payload: {
        score: 100,
        passed: true,
        answers: [{ questionId: QUESTION_ID, selectedOptionId: OPTION_ID }],
      },
    });
    expect(res.statusCode).toBe(400);
    expect(attemptService.submitAttempt).not.toHaveBeenCalled();
  });

  it('rejects non-UUID answer IDs with 400', async () => {
    allowed = true;
    const res = await app.inject({
      method: 'POST',
      url: `/api/v1/learning/exam-attempts/${ATTEMPT_ID}/submit`,
      payload: {
        answers: [{ questionId: 'bad-id', selectedOptionId: OPTION_ID }],
      },
    });
    expect(res.statusCode).toBe(400);
    expect(attemptService.submitAttempt).not.toHaveBeenCalled();
  });

  it('accepts valid submission payload and delegates scoring to service', async () => {
    allowed = true;
    const res = await app.inject({
      method: 'POST',
      url: `/api/v1/learning/exam-attempts/${ATTEMPT_ID}/submit`,
      payload: {
        answers: [{ questionId: QUESTION_ID, selectedOptionId: OPTION_ID }],
      },
    });
    expect(res.statusCode).toBe(201);
    expect(attemptService.submitAttempt).toHaveBeenCalledWith(
      'user-1',
      ATTEMPT_ID,
      { answers: [{ questionId: QUESTION_ID, selectedOptionId: OPTION_ID }] },
    );
  });

  it('rejects creating a question with fewer than 2 options', async () => {
    allowed = true;
    const res = await app.inject({
      method: 'POST',
      url: '/api/v1/learning/questions',
      payload: {
        topic: 'Signs',
        prompt: 'Stop sign?',
        options: [{ optionKey: 'A', text: 'Stop', isCorrect: true }],
      },
    });
    expect(res.statusCode).toBe(400);
    expect(questionService.create).not.toHaveBeenCalled();
  });

  it('rejects malformed examId with 400', async () => {
    allowed = true;
    const res = await app.inject({
      method: 'GET',
      url: '/api/v1/learning/exams/not-a-uuid/attempts/active',
    });
    expect(res.statusCode).toBe(400);
    expect(attemptService.getActiveAttempt).not.toHaveBeenCalled();
  });

  it('passes includeAnswerKey=false when non-managing user lists questions', async () => {
    allowed = true;
    const res = await app.inject({
      method: 'GET',
      url: '/api/v1/learning/questions',
    });
    expect(res.statusCode).toBe(200);
    expect(questionService.list).toHaveBeenCalledWith({}, false);
  });
});
