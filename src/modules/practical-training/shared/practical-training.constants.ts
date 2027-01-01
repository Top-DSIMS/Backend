import type { AuthSession } from '../../../auth/auth.service';

/** Reference-id prefixes for human-readable Practical Training identifiers (SYN-<PREFIX>-#####). */
export const TRAINER_PROFILE_PREFIX = 'TRN';
export const TRAINER_DOC_PREFIX = 'TDC';
export const TRAINING_SESSION_PREFIX = 'SES';
export const SESSION_SUBSTITUTION_PREFIX = 'SUB';
export const RESCHEDULE_REQUEST_PREFIX = 'RSC';
export const WAITLIST_ENTRY_PREFIX = 'WTL';
export const ATTENDANCE_RECORD_PREFIX = 'ATT';
export const QR_ATTENDANCE_LOG_PREFIX = 'QRL';
export const ATTENDANCE_CORRECTION_PREFIX = 'ACR';
export const ASSET_ASSIGNMENT_PREFIX = 'ASG';

/** Standard practical training session duration in minutes (1 hour). */
export const STANDARD_SESSION_DURATION_MINUTES = 60;

/** Hours a student has to accept a waitlist offer. */
export const WAITLIST_OFFER_HOURS = 24;

/** Grace period in minutes after scheduledStartAt before marking arrival as LATE. */
export const DEFAULT_LATE_GRACE_MINUTES = 10;

/** Default QR token validity in minutes. */
export const DEFAULT_QR_TTL_MINUTES = 90;

/** Default geofence radius in meters when yard does not specify one. */
export const DEFAULT_GEOFENCE_RADIUS_METERS = 150;

/** Permission resources gating Practical Training routes. */
export const PRACTICAL_PERMISSIONS = {
  trainers: 'training:trainers',
  schedules: 'training:schedules',
  attendance: 'training:attendance',
  ratings: 'training:ratings',
} as const;

export function isAdminRole(user: AuthSession['user'] | undefined): boolean {
  return user?.role === 'SUPER_ADMIN' || user?.role === 'ADMIN';
}

/** True when actor is Registrar/Admin able to register & manage trainers, assign vehicles, verify docs. */
export function canManageTrainers(
  user: AuthSession['user'] | undefined,
): boolean {
  return Boolean(
    isAdminRole(user) ||
    user?.permissions?.[PRACTICAL_PERMISSIONS.trainers]?.includes('create') ||
    user?.permissions?.[PRACTICAL_PERMISSIONS.trainers]?.includes('assign') ||
    user?.permissions?.[PRACTICAL_PERMISSIONS.trainers]?.includes('approve'),
  );
}

/** True when actor is Management/Registrar/Admin able to view all trainers and performance reports. */
export function canViewAllTrainers(
  user: AuthSession['user'] | undefined,
): boolean {
  return Boolean(
    canManageTrainers(user) ||
    user?.permissions?.[PRACTICAL_PERMISSIONS.trainers]?.includes('export'),
  );
}

/** True when actor is Registrar/Admin able to create/modify sessions, approve reschedules, manage waitlists. */
export function canManageSchedules(
  user: AuthSession['user'] | undefined,
): boolean {
  return Boolean(
    isAdminRole(user) ||
    user?.permissions?.[PRACTICAL_PERMISSIONS.schedules]?.includes('assign') ||
    user?.permissions?.[PRACTICAL_PERMISSIONS.schedules]?.includes('approve'),
  );
}

/** True when actor is Management/Registrar/Admin able to view all schedules across the school. */
export function canViewAllSchedules(
  user: AuthSession['user'] | undefined,
): boolean {
  return Boolean(
    canManageSchedules(user) ||
    user?.permissions?.[PRACTICAL_PERMISSIONS.schedules]?.includes('export'),
  );
}

/** True when actor is Registrar/Admin able to approve/reject attendance corrections. */
export function canApproveAttendanceCorrections(
  user: AuthSession['user'] | undefined,
): boolean {
  return Boolean(
    isAdminRole(user) ||
    user?.permissions?.[PRACTICAL_PERMISSIONS.attendance]?.includes('approve'),
  );
}

/** True when actor is Management/Registrar/Admin able to view school-wide attendance dashboards/reports. */
export function canViewAllAttendance(
  user: AuthSession['user'] | undefined,
): boolean {
  return Boolean(
    canApproveAttendanceCorrections(user) ||
    user?.permissions?.[PRACTICAL_PERMISSIONS.attendance]?.includes('export'),
  );
}

/** Spec §7.7: trainer ratings are visible to Management only. */
export function canViewRatings(user: AuthSession['user'] | undefined): boolean {
  return Boolean(
    user?.permissions?.[PRACTICAL_PERMISSIONS.ratings]?.includes('list'),
  );
}
