import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { Test, type TestingModule } from '@nestjs/testing';
import { FastifyAdapter } from '@nestjs/platform-fastify';
import type { NestFastifyApplication } from '@nestjs/platform-fastify';
import { Reflector } from '@nestjs/core';
import { GroupController } from '../../src/modules/group/group.controller';
import { GroupService } from '../../src/modules/group/group.service';
import { PermissionGuard } from '../../src/common/guards/permission.guard';
import { RolesGuard } from '../../src/common/guards/roles.guard';
import { UserController } from '../../src/modules/user/user.controller';
import { UserService } from '../../src/modules/user/user.service';
import { PermissionResolverService } from '../../src/modules/permission/permission-resolver.service';

@Injectable()
class StubAuthGuard implements CanActivate {
  constructor(private readonly user: { id: string; role: string }) {}
  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest();
    req.user = {
      id: this.user.id,
      role: this.user.role,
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

describe('Authorization (e2e-style HTTP)', () => {
  describe('UserController + PermissionGuard', () => {
    let app: NestFastifyApplication;
    let userService: { findAll: jest.Mock; getMe: jest.Mock };

    beforeAll(async () => {
      userService = {
        findAll: jest.fn(),
        getMe: jest.fn().mockResolvedValue({
          id: 'user-1',
          email: 'e2e@example.com',
          name: 'E2E User',
        }),
      };
      const moduleRef: TestingModule = await Test.createTestingModule({
        controllers: [UserController],
        providers: [
          PermissionGuard,
          Reflector,
          { provide: UserService, useValue: userService },
          {
            provide: PermissionResolverService,
            useValue: {
              checkAccess: jest.fn().mockResolvedValue(false),
            },
          },
        ],
      }).compile();

      app = moduleRef.createNestApplication(
        new FastifyAdapter({ logger: false }),
      );
      app.setGlobalPrefix('api/v1');
      app.useGlobalGuards(new StubAuthGuard({ id: 'user-1', role: 'USER' }));
      await app.init();
    });

    afterAll(async () => {
      await app?.close();
    });

    it('GET /api/v1/users returns 403 when user lacks system:users list', async () => {
      const res = await app.inject({ method: 'GET', url: '/api/v1/users' });
      expect(res.statusCode).toBe(403);
      expect(userService.findAll).not.toHaveBeenCalled();
    });

    it('GET /api/v1/users/me returns 200 for authenticated user (self route)', async () => {
      const res = await app.inject({ method: 'GET', url: '/api/v1/users/me' });
      expect(res.statusCode).toBe(200);
      expect(userService.getMe).toHaveBeenCalledWith('user-1');
    });
  });

  describe('GroupController + RolesGuard', () => {
    let app: NestFastifyApplication;
    let groupService: { findAll: jest.Mock };

    beforeAll(async () => {
      groupService = { findAll: jest.fn() };
      const moduleRef: TestingModule = await Test.createTestingModule({
        controllers: [GroupController],
        providers: [
          RolesGuard,
          Reflector,
          { provide: GroupService, useValue: groupService },
        ],
      }).compile();

      app = moduleRef.createNestApplication(
        new FastifyAdapter({ logger: false }),
      );
      app.setGlobalPrefix('api/v1');
      app.useGlobalGuards(new StubAuthGuard({ id: 'user-1', role: 'USER' }));
      await app.init();
    });

    afterAll(async () => {
      await app?.close();
    });

    it('GET /api/v1/groups returns 403 for non-admin role', async () => {
      const res = await app.inject({ method: 'GET', url: '/api/v1/groups' });
      expect(res.statusCode).toBe(403);
      expect(groupService.findAll).not.toHaveBeenCalled();
    });
  });
});
