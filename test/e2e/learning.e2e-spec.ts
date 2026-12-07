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
import { CourseController } from '../../src/modules/learning/courses/course.controller';
import { CourseService } from '../../src/modules/learning/courses/course.service';
import { PermissionResolverService } from '../../src/modules/permission/permission-resolver.service';
import { ProgressController } from '../../src/modules/learning/progress/progress.controller';
import { ProgressService } from '../../src/modules/learning/progress/progress.service';

const COURSE_ID = '11111111-1111-4111-8111-111111111111';
const LESSON_ID = '22222222-2222-4222-8222-222222222222';

@Injectable()
class StubAuthGuard implements CanActivate {
  constructor(
    private readonly user: {
      id: string;
      role: string;
      permissions: Record<string, string[]>;
    },
  ) {}

  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest();
    req.user = {
      ...this.user,
      name: 'E2E User',
      email: 'e2e@example.com',
      emailVerified: true,
      image: null,
      referenceId: null,
      authorityBundle: {},
    };
    return true;
  }
}

describe('Learning LMS (e2e-style HTTP)', () => {
  let app: NestFastifyApplication;
  let allowed = false;
  let courseService: Record<string, jest.Mock>;
  let progressService: Record<string, jest.Mock>;

  beforeAll(async () => {
    courseService = {
      create: jest.fn().mockResolvedValue({ id: COURSE_ID }),
      list: jest.fn().mockResolvedValue({ data: [], total: 0 }),
      getById: jest.fn(),
      update: jest.fn(),
      publish: jest
        .fn()
        .mockResolvedValue({ id: COURSE_ID, status: 'PUBLISHED' }),
      unpublish: jest.fn(),
    };
    progressService = {
      startLesson: jest.fn().mockResolvedValue({ lessonId: LESSON_ID }),
      completeLesson: jest.fn(),
      getMyProgress: jest.fn(),
      getCourseProgress: jest.fn(),
      getTraineeProgress: jest.fn(),
    };

    const moduleRef: TestingModule = await Test.createTestingModule({
      controllers: [CourseController, ProgressController],
      providers: [
        PermissionGuard,
        Reflector,
        { provide: CourseService, useValue: courseService },
        { provide: ProgressService, useValue: progressService },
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
    app.useGlobalGuards(
      new StubAuthGuard({
        id: 'user-1',
        role: 'USER',
        permissions: {},
      }),
    );
    await app.init();
  });

  beforeEach(() => {
    allowed = false;
  });

  afterAll(async () => {
    await app?.close();
  });

  it('denies course publication to users without the update permission', async () => {
    const res = await app.inject({
      method: 'PATCH',
      url: `/api/v1/learning/courses/${COURSE_ID}/publish`,
    });

    expect(res.statusCode).toBe(403);
    expect(courseService.publish).not.toHaveBeenCalled();
  });

  it('allows staff with the update permission to publish a course', async () => {
    allowed = true;
    const res = await app.inject({
      method: 'PATCH',
      url: `/api/v1/learning/courses/${COURSE_ID}/publish`,
    });

    expect(res.statusCode).toBe(200);
    expect(courseService.publish).toHaveBeenCalledWith(COURSE_ID);
  });

  it('denies recording lesson progress without the update permission', async () => {
    const res = await app.inject({
      method: 'POST',
      url: `/api/v1/learning/lessons/${LESSON_ID}/start`,
    });

    expect(res.statusCode).toBe(403);
    expect(progressService.startLesson).not.toHaveBeenCalled();
  });

  it('records a lesson start for an authorized trainee', async () => {
    allowed = true;
    const res = await app.inject({
      method: 'POST',
      url: `/api/v1/learning/lessons/${LESSON_ID}/start`,
    });

    expect(res.statusCode).toBe(201);
    expect(progressService.startLesson).toHaveBeenCalledWith(
      'user-1',
      LESSON_ID,
    );
  });

  it('rejects a course creation body that fails validation', async () => {
    allowed = true;
    const res = await app.inject({
      method: 'POST',
      url: '/api/v1/learning/courses',
      payload: { description: 'missing title and licenseClass' },
    });

    expect(res.statusCode).toBe(400);
    expect(courseService.create).not.toHaveBeenCalled();
  });

  it('rejects unknown fields in a course creation body', async () => {
    allowed = true;
    const res = await app.inject({
      method: 'POST',
      url: '/api/v1/learning/courses',
      payload: { unexpected: true },
    });

    expect(res.statusCode).toBe(400);
    expect(courseService.create).not.toHaveBeenCalled();
  });

  it('rejects a malformed course id with 400', async () => {
    allowed = true;
    const res = await app.inject({
      method: 'GET',
      url: '/api/v1/learning/courses/not-a-uuid',
    });

    expect(res.statusCode).toBe(400);
    expect(courseService.getById).not.toHaveBeenCalled();
  });

  it('rejects a malformed lesson id before touching progress', async () => {
    allowed = true;
    const res = await app.inject({
      method: 'POST',
      url: '/api/v1/learning/lessons/not-a-uuid/complete',
    });

    expect(res.statusCode).toBe(400);
    expect(progressService.completeLesson).not.toHaveBeenCalled();
  });
});
