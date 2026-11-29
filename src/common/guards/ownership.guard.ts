import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { RequestWithUser } from '../../auth/better-auth.guard';
import { UserRole } from '../decorators/roles.decorator';

export const OWNERSHIP_KEY = 'ownership';

/**
 * Guard that ensures the authenticated user owns the resource.
 * The resource owner ID must be available as `request.resourceOwnerId`
 * (set by the controller or a preceding interceptor).
 *
 * Admins and super-admins bypass this check.
 */
@Injectable()
export class OwnershipGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const request = context
      .switchToHttp()
      .getRequest<RequestWithUser & { resourceOwnerId?: string }>();
    const user = request.user;

    if (!user) throw new ForbiddenException('Access denied');

    const userRole: string = user.role ?? 'user';
    if ([UserRole.ADMIN, UserRole.SUPER_ADMIN].includes(userRole as UserRole)) {
      return true;
    }

    if (!request.resourceOwnerId) return true;

    if (request.resourceOwnerId !== user.id) {
      throw new ForbiddenException(
        'You do not have permission to modify this resource',
      );
    }

    return true;
  }
}
