import { ForbiddenException } from '@nestjs/common';

/**
 * Creating staff accounts is reserved for admins. This checks the system role
 * itself, so no authority bundle or custom role can grant it.
 */
export function assertAdmin(
  actor: { role?: string | null } | null | undefined,
  activity: string,
): void {
  if (actor?.role !== 'ADMIN' && actor?.role !== 'SUPER_ADMIN') {
    throw new ForbiddenException(`Only an admin can ${activity}`);
  }
}
