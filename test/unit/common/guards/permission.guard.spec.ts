import { ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { AuthSession } from '@/auth/auth.service';
import { PermissionResolverService } from '@/modules/permission/permission-resolver.service';
import { PermissionGuard } from '@/common/guards/permission.guard';
import { SelfService } from '@/common/decorators/self-service.decorator';
import { Env } from '@/utils/env';

function mkExecutionContext(opts: {
  meta?: {
    resource: string;
    action: string;
    resourceIdParam?: string;
    selfTarget?: boolean;
  };
  user?: AuthSession['user'] | null;
  params?: Record<string, string>;
}): ExecutionContext {
  const request = {
    user: opts.user === null ? undefined : opts.user,
    params: opts.params ?? {},
  };
  const handlerRef = function handler() {};
  const controllerRef = class TestController {};
  return {
    getHandler: () => handlerRef,
    getClass: () => controllerRef,
    switchToHttp: () => ({
      getRequest: () => request,
    }),
  } as unknown as ExecutionContext;
}

describe('PermissionGuard', () => {
  let reflector: Reflector;
  let resolver: jest.Mocked<Pick<PermissionResolverService, 'checkAccess'>>;
  let guard: PermissionGuard;

  const baseUser: AuthSession['user'] = {
    id: 'user-1',
    name: 'Test',
    email: 't@test.com',
    emailVerified: true,
    image: null,
    referenceId: null,
    role: 'READER',
    onboardingCompleted: true,
    hasTraineeProfile: false,
    authorityBundle: null,
    permissions: {},
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  beforeEach(() => {
    delete process.env.PERMISSION_GUARD_STRICT;
    Env.__resetForTests();
    reflector = new Reflector();
    resolver = { checkAccess: jest.fn() };
    guard = new PermissionGuard(
      reflector,
      resolver as unknown as PermissionResolverService,
    );
  });

  it('permits when no RequirePermission metadata', async () => {
    jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue(undefined);
    const ctx = mkExecutionContext({ user: baseUser });
    await expect(guard.canActivate(ctx)).resolves.toBe(true);
    expect(resolver.checkAccess).not.toHaveBeenCalled();
  });

  it('denies when no RequirePermission metadata and PERMISSION_GUARD_STRICT', async () => {
    process.env.PERMISSION_GUARD_STRICT = 'true';
    Env.__resetForTests();
    jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue(undefined);
    const ctx = mkExecutionContext({ user: baseUser });
    await expect(guard.canActivate(ctx)).rejects.toThrow(ForbiddenException);
    expect(resolver.checkAccess).not.toHaveBeenCalled();
  });

  it('throws ForbiddenException when user missing', async () => {
    jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue({
      resource: 'document:files',
      action: 'read',
    });
    const ctx = mkExecutionContext({ user: null });
    await expect(guard.canActivate(ctx)).rejects.toThrow(ForbiddenException);
    expect(resolver.checkAccess).not.toHaveBeenCalled();
  });

  it('throws when checkAccess returns false', async () => {
    jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue({
      resource: 'document:files',
      action: 'read',
    });
    resolver.checkAccess.mockResolvedValue(false);
    const ctx = mkExecutionContext({ user: baseUser });
    await expect(guard.canActivate(ctx)).rejects.toThrow(/Access denied/);
    expect(resolver.checkAccess).toHaveBeenCalledWith(
      baseUser.id,
      'READER',
      'document:files',
      'read',
      {},
    );
  });

  it('returns true when checkAccess returns true', async () => {
    jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue({
      resource: 'document:files',
      action: 'read',
    });
    resolver.checkAccess.mockResolvedValue(true);
    const ctx = mkExecutionContext({ user: baseUser });
    await expect(guard.canActivate(ctx)).resolves.toBe(true);
  });

  it('passes workspaceId in resourceContext for workspace-scoped resource', async () => {
    jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue({
      resource: 'workspace:settings',
      action: 'read',
      resourceIdParam: 'workspaceId',
    });
    resolver.checkAccess.mockResolvedValue(true);
    const ctx = mkExecutionContext({
      user: baseUser,
      params: { workspaceId: 'ws-1' },
    });
    await guard.canActivate(ctx);
    expect(resolver.checkAccess).toHaveBeenCalledWith(
      baseUser.id,
      'READER',
      'workspace:settings',
      'read',
      expect.objectContaining({
        id: 'ws-1',
        workspaceId: 'ws-1',
      }),
    );
  });

  it('passes id in resourceContext for task-scoped resource', async () => {
    jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue({
      resource: 'task:details',
      action: 'read',
      resourceIdParam: 'taskId',
    });
    resolver.checkAccess.mockResolvedValue(true);
    const ctx = mkExecutionContext({
      user: baseUser,
      params: { taskId: 'task-99' },
    });
    await guard.canActivate(ctx);
    expect(resolver.checkAccess).toHaveBeenCalledWith(
      baseUser.id,
      'READER',
      'task:details',
      'read',
      expect.objectContaining({ id: 'task-99' }),
    );
  });

  it('passes empty resource context when selfTarget metadata is set', async () => {
    jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue({
      resource: 'system:users',
      action: 'read',
      selfTarget: true,
    });
    resolver.checkAccess.mockResolvedValue(true);
    const ctx = mkExecutionContext({ user: baseUser });
    await guard.canActivate(ctx);
    expect(resolver.checkAccess).toHaveBeenCalledWith(
      baseUser.id,
      'READER',
      'system:users',
      'read',
      {},
    );
  });

  it('passes projectId in resourceContext when resourceIdParam and project resource', async () => {
    jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue({
      resource: 'project:details',
      action: 'read',
      resourceIdParam: 'projectId',
    });
    resolver.checkAccess.mockResolvedValue(true);
    const ctx = mkExecutionContext({
      user: baseUser,
      params: { projectId: 'proj-uuid-1' },
    });
    await guard.canActivate(ctx);
    expect(resolver.checkAccess).toHaveBeenCalledWith(
      baseUser.id,
      'READER',
      'project:details',
      'read',
      expect.objectContaining({
        id: 'proj-uuid-1',
        projectId: 'proj-uuid-1',
      }),
    );
  });

  describe('self-service routes', () => {
    const selfServiceContext = (user: AuthSession['user'] | null) => {
      const ctx = mkExecutionContext({ user });
      SelfService()(ctx.getHandler());
      return ctx;
    };

    it('needs a session but no bundle permission', async () => {
      await expect(
        guard.canActivate(selfServiceContext(baseUser)),
      ).resolves.toBe(true);
      expect(resolver.checkAccess).not.toHaveBeenCalled();
    });

    it('is refused without a session', async () => {
      await expect(
        guard.canActivate(selfServiceContext(null)),
      ).rejects.toThrow();
    });
  });
});
