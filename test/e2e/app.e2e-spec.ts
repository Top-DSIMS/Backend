import { INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { ConfigModule } from '@nestjs/config';
import { FastifyAdapter } from '@nestjs/platform-fastify';
import { HealthModule } from '../../src/health/health.module';
import { PrismaModule } from '../../src/prisma/prisma.module';
import { PrismaService } from '../../src/prisma/prisma.service';

/**
 * Minimal e2e: health live endpoint. Mocks PrismaService so no DB is required.
 * Uses Fastify inject() for HTTP (supertest does not work with Fastify).
 */
describe('Health (e2e)', () => {
  let app: INestApplication;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({ isGlobal: true }),
        PrismaModule,
        HealthModule,
      ],
    })
      .overrideProvider(PrismaService)
      .useValue({
        client: {
          $queryRaw: jest.fn().mockResolvedValue([]),
        },
      })
      .compile();

    app = moduleFixture.createNestApplication(new FastifyAdapter());
    app.setGlobalPrefix('api/v1');
    await app.init();
  });

  afterAll(async () => {
    await app?.close();
  });

  it('GET /api/v1/health/live returns 200 and status ok', async () => {
    const fastify = app.getHttpAdapter().getInstance();
    const res = await fastify.inject({
      method: 'GET',
      url: '/api/v1/health/live',
    });
    expect(res.statusCode).toBe(200);
    const body = JSON.parse(res.payload as string);
    expect(body).toHaveProperty('status', 'ok');
    expect(body).toHaveProperty('service', 'kalab-nestjsboilerplate');
  });
});
