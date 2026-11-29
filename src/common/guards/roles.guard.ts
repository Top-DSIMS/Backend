import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { RequestWithUser } from '../../auth/better-auth.guard';
import { ROLES_KEY, UserRole } from '../decorators/roles.decorator';

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const requiredRoles = this.reflector.getAllAndOverride<UserRole[]>(
      ROLES_KEY,
      [context.getHandler(), context.getClass()],
    );

    if (!requiredRoles || requiredRoles.length === 0) return true;

    const request = context.switchToHttp().getRequest<RequestWithUser>();
    const user = request.user;

    if (!user) throw new ForbiddenException('Access denied');

    const userRole: string = (user.role ?? 'user').toString();

    // Normalize for comparison: DB uses USER/ADMIN/SUPER_ADMIN, enum uses user/admin/super_admin
    const userRoleNorm = userRole.toLowerCase().replace(/-/g, '_');

    // Super admin can access everything
    if (userRoleNorm === UserRole.SUPER_ADMIN) return true;

    const hasRole = requiredRoles.some(
      (role) => role.toLowerCase().replace(/-/g, '_') === userRoleNorm,
    );
    if (!hasRole) {
      throw new ForbiddenException(
        `Access denied. Required roles: ${requiredRoles.join(', ')}`,
      );
    }

    return true;
  }
}
