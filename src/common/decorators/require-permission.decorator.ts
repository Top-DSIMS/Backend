import { SetMetadata } from '@nestjs/common';

export const PERMISSION_KEY = 'require_permission';

export interface PermissionMeta {
  /** PermissionResource slug, e.g. 'project:details', 'task:details' */
  resource: string;
  /** PermissionAction slug, e.g. 'read', 'create' */
  action: string;
  /**
   * Optional: name of the route param that holds the resource UUID.
   * When provided, the guard passes the resource id to the ABAC context.
   * E.g. 'id' for GET /projects/:id
   */
  resourceIdParam?: string;
}

export const RequirePermission = (meta: PermissionMeta) =>
  SetMetadata(PERMISSION_KEY, meta);
