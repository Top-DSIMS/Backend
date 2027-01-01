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
import { AttendanceController } from '../../src/modules/practical-training/attendance/attendance.controller';
import { AttendanceService } from '../../src/modules/practical-training/attendance/attendance.service';
import { SchedulingController } from '../../src/modules/practical-training/scheduling/scheduling.controller';
import { SchedulingService } from '../../src/modules/practical-training/scheduling/scheduling.service';
import { TrainerController } from '../../src/modules/practical-training/trainers/trainer.controller';
import { TrainerRatingService } from '../../src/modules/practical-training/trainers/trainer-rating.service';
import { TrainerService } from '../../src/modules/practical-training/trainers/trainer.service';
import { PermissionResolverService } from '../../src/modules/permission/permission-resolver.service';

const UUID_1 = '11111111-1111-4111-8111-111111111111';
const UUID_2 = '22222222-2222-4222-8222-222222222222';
const UUID_3 = '33333333-3333-4333-8333-333333333333';
const UUID_4 = '44444444-4444-4444-8444-444444444444';

@Injectable()
class StubAuthGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest();
    req.user = {
      id: UUID_1,
      role: 'USER',
      name: 'Registrar User',
      email: 'registrar@example.com',
      emailVerified: true,
      image: null,
      referenceId: null,
      authorityBundle: {},
      permissions: {},
    };
    return true;
  }
}

describe('Practical Training Management (e2e-style HTTP)', () => {
  let app: NestFastifyApplication;
  let allowed = false;
  let trainerService: Record<string, jest.Mock>;
  let schedulingService: Record<string, jest.Mock>;
  let attendanceService: Record<string, jest.Mock>;

  beforeAll(async () => {
    trainerService = {
      registerTrainer: jest.fn().mockResolvedValue({ id: UUID_1 }),
      listTrainers: jest.fn().mockResolvedValue({ data: [], total: 0 }),
      getPerformanceReport: jest.fn().mockResolvedValue({ trainers: [] }),
    };

    schedulingService = {
      createSession: jest.fn().mockResolvedValue({ id: UUID_1 }),
      listSessions: jest.fn().mockResolvedValue({ data: [], total: 0 }),
      autoMatch: jest.fn().mockResolvedValue({ recommendations: [] }),
    };

    attendanceService = {
      generateSessionQr: jest.fn().mockResolvedValue({ qrToken: 'tok-1' }),
      checkIn: jest
        .fn()
        .mockResolvedValue({ attendanceRecord: { id: UUID_1 } }),
      checkOut: jest
        .fn()
        .mockResolvedValue({ attendanceRecord: { id: UUID_1 } }),
      getRegistrarDashboard: jest.fn().mockResolvedValue({ summary: {} }),
    };

    const moduleRef: TestingModule = await Test.createTestingModule({
      controllers: [
        TrainerController,
        SchedulingController,
        AttendanceController,
      ],
      providers: [
        { provide: TrainerService, useValue: trainerService },
        { provide: TrainerRatingService, useValue: {} },
        { provide: SchedulingService, useValue: schedulingService },
        { provide: AttendanceService, useValue: attendanceService },
        {
          provide: PermissionResolverService,
          useValue: { checkAccess: jest.fn(async () => allowed) },
        },
        Reflector,
        PermissionGuard,
      ],
    })
      .overrideGuard(PermissionGuard)
      .useValue(
        new PermissionGuard(new Reflector(), {
          checkAccess: jest.fn(async () => allowed),
        } as any),
      )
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

  it('returns 403 when user lacks permission on practical-training endpoints', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/practical-training/trainers',
    });
    expect(res.statusCode).toBe(403);
  });

  it('validates DTOs with 400 on invalid payloads', async () => {
    allowed = true;

    const res = await app.inject({
      method: 'POST',
      url: '/practical-training/schedules/sessions',
      payload: {
        traineeUserId: 'not a user id!',
        trainerUserId: UUID_2,
        vehicleId: UUID_3,
        yardId: UUID_4,
        startAt: '2026-12-28T09:00:00Z',
      },
    });
    expect(res.statusCode).toBe(400);
  });

  it('allows authorized session creation and QR check-in', async () => {
    allowed = true;

    const createRes = await app.inject({
      method: 'POST',
      url: '/practical-training/schedules/sessions',
      payload: {
        traineeUserId: UUID_1,
        trainerUserId: UUID_2,
        vehicleId: UUID_3,
        yardId: UUID_4,
        startAt: '2026-12-28T09:00:00Z',
      },
    });
    expect(createRes.statusCode).toBe(201);
    expect(schedulingService.createSession).toHaveBeenCalledTimes(1);

    const betterAuthIdRes = await app.inject({
      method: 'POST',
      url: '/practical-training/schedules/sessions',
      payload: {
        traineeUserId: 'FYlpm4hwUeefywxwm30I7OHa3b6TOVwI',
        trainerUserId: UUID_2,
        vehicleId: UUID_3,
        yardId: UUID_4,
        startAt: '2026-12-28T09:00:00Z',
      },
    });
    expect(betterAuthIdRes.statusCode).toBe(201);

    const checkInRes = await app.inject({
      method: 'POST',
      url: '/practical-training/attendance/check-in',
      payload: {
        token: 'sample-qr-token',
        latitude: 9.03,
        longitude: 38.74,
      },
    });
    expect(checkInRes.statusCode).toBe(201);
    expect(attendanceService.checkIn).toHaveBeenCalledTimes(1);
  });
});
