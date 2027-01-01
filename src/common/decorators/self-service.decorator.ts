import { SetMetadata } from '@nestjs/common';

export const SELF_SERVICE_KEY = 'self_service_route';

/**
 * Marks a route that acts only on the signed-in user's own account (taken from
 * the session, never from the request). `PermissionGuard` then requires a
 * session but no bundle permission.
 */
export const SelfService = () => SetMetadata(SELF_SERVICE_KEY, true);
