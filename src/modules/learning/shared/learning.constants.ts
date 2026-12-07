import type { AuthSession } from '../../../auth/auth.service';

/** Reference-id prefixes for human-readable LMS identifiers (SYN-<PREFIX>-#####). */
export const COURSE_REFERENCE_PREFIX = 'CRS';
export const MODULE_REFERENCE_PREFIX = 'MOD';
export const LESSON_REFERENCE_PREFIX = 'LSN';

/** Permission resources gating LMS routes. */
export const LEARNING_PERMISSIONS = {
  courses: 'learning:courses',
  content: 'learning:content',
  progress: 'learning:progress',
} as const;

/** True when the actor may manage (create/update/publish) course content. */
export function canManageLearning(
  user: AuthSession['user'] | undefined,
): boolean {
  return Boolean(
    user?.permissions?.[LEARNING_PERMISSIONS.courses]?.includes('update'),
  );
}
