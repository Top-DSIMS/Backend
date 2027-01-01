import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  Logger,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { RequestWithUser } from '../../auth/better-auth.guard';
import { PermissionResolverService } from '../../modules/permission/permission-resolver.service';
import { Env } from '../../utils/env';
import {
  PERMISSION_KEY,
  type PermissionMeta,
} from '../decorators/require-permission.decorator';
import { SELF_SERVICE_KEY } from '../decorators/self-service.decorator';

@Injectable()
export class PermissionGuard implements CanActivate {
  private readonly logger = new Logger(PermissionGuard.name);

  constructor(
    private readonly reflector: Reflector,
    private readonly permissionResolver: PermissionResolverService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const meta = this.reflector.getAllAndOverride<PermissionMeta>(
      PERMISSION_KEY,
      [context.getHandler(), context.getClass()],
    );

    if (
      !meta &&
      this.reflector.get<boolean>(SELF_SERVICE_KEY, context.getHandler())
    ) {
      const { user } = context.switchToHttp().getRequest<RequestWithUser>();
      if (!user) throw new ForbiddenException('Access denied');
      return true;
    }

    if (!meta) {
      if (Env.permissionGuardStrict) {
        this.logger.warn(
          'PermissionGuard: strict mode — no @RequirePermission metadata. Access denied.',
        );
        throw new ForbiddenException(
          'Access denied: missing permission metadata for this route',
        );
      }
      this.logger.debug('No permission metadata found. Permitting request.');
      return true;
    }

    const request = context
      .switchToHttp()
      .getRequest<RequestWithUser & { params?: Record<string, string> }>();
    const user = request.user;

    if (!user) {
      this.logger.warn('PermissionGuard: No user on request. Access denied.');
      throw new ForbiddenException('Access denied');
    }

    const userRole: string = user.role ?? 'USER';
    const resourceId = meta.resourceIdParam
      ? request.params?.[meta.resourceIdParam]
      : undefined;

    let resourceContext: Record<string, unknown> = resourceId
      ? { id: resourceId }
      : {};

    // Extension point: set route param ids as scope hints (no DB join until you add workspace/project domains).
    if (resourceId) {
      if (meta.resource?.startsWith('project')) {
        resourceContext = {
          ...resourceContext,
          projectId: resourceId,
        };
      } else if (meta.resource?.startsWith('task')) {
        resourceContext = { ...resourceContext, id: resourceId };
      } else if (meta.resource?.startsWith('workspace')) {
        resourceContext = {
          ...resourceContext,
          workspaceId: resourceId,
        };
      }
    }

    this.logger.debug(
      `PermissionGuard: Checking permission '${meta.action}' on '${meta.resource}' for userId=${user.id} (role=${userRole}), resourceContext=${JSON.stringify(
        resourceContext,
      )}`,
    );

    const allowed = await this.permissionResolver.checkAccess(
      user.id,
      userRole,
      meta.resource,
      meta.action,
      resourceContext,
    );

    if (!allowed) {
      this.logger.warn(
        `PermissionGuard: DENIED userId=${user.id} (role=${userRole}) for '${meta.action}' on '${meta.resource}' with context ${JSON.stringify(
          resourceContext,
        )}`,
      );
      throw new ForbiddenException(
        `Access denied: you do not have '${meta.action}' permission on '${meta.resource}'`,
      );
    }

    this.logger.log(
      `PermissionGuard: ALLOWED userId=${user.id} (role=${userRole}) for '${meta.action}' on '${meta.resource}' with context ${JSON.stringify(
        resourceContext,
      )}`,
    );

    return true;
  }
}
