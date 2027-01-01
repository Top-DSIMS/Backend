import type { AuthSession } from '../../../auth/auth.service';

/** Reference-id prefixes for human-readable LMS identifiers (SYN-<PREFIX>-#####). */
export const COURSE_REFERENCE_PREFIX = 'CRS';
export const MODULE_REFERENCE_PREFIX = 'MOD';
export const LESSON_REFERENCE_PREFIX = 'LSN';
export const QUESTION_REFERENCE_PREFIX = 'QST';
export const EXAM_REFERENCE_PREFIX = 'EXM';
export const EXAM_ATTEMPT_REFERENCE_PREFIX = 'EXA';
export const CHECKLIST_REFERENCE_PREFIX = 'CHK';
export const SKILL_REFERENCE_PREFIX = 'SKL';
export const PRACTICAL_ASSESSMENT_REFERENCE_PREFIX = 'PRA';
export const SKILL_SCORE_REFERENCE_PREFIX = 'SKC';
export const CERTIFICATE_REFERENCE_PREFIX = 'CRT';
export const RESOURCE_REFERENCE_PREFIX = 'RES';

/** Default number of questions sampled when an exam does not set questionCount. */
export const DEFAULT_MOCK_EXAM_QUESTION_COUNT = 20;

/** Default minimum percentage required to pass a practical assessment. */
export const DEFAULT_PRACTICAL_PASS_THRESHOLD = 70;

/** Permission resources gating LMS routes. */
export const LEARNING_PERMISSIONS = {
  courses: 'learning:courses',
  content: 'learning:content',
  progress: 'learning:progress',
  questions: 'learning:questions',
  exams: 'learning:exams',
  examAttempts: 'learning:exam-attempts',
  checklists: 'learning:checklists',
  practicalAssessments: 'learning:practical-assessments',
  certificates: 'learning:certificates',
  resources: 'learning:resources',
} as const;

/** True when the actor may manage (create/update/publish) course content (theory teacher/admin). */
export function canManageLearning(
  user: AuthSession['user'] | undefined,
): boolean {
  return Boolean(
    user?.permissions?.[LEARNING_PERMISSIONS.courses]?.includes('update') ||
    user?.permissions?.[LEARNING_PERMISSIONS.content]?.includes('update'),
  );
}

/** True when the actor may manage resource library / intro materials. */
export function canManageResources(
  user: AuthSession['user'] | undefined,
): boolean {
  return Boolean(
    user?.permissions?.[LEARNING_PERMISSIONS.resources]?.includes('update') ||
    user?.permissions?.[LEARNING_PERMISSIONS.resources]?.includes('create'),
  );
}

/** True when the actor may manage question bank items and view answer keys. */
export function canManageQuestions(
  user: AuthSession['user'] | undefined,
): boolean {
  return Boolean(
    user?.permissions?.[LEARNING_PERMISSIONS.questions]?.includes('update'),
  );
}

/** True when the actor may manage mock exams and view trainees' attempts/results. */
export function canManageExams(user: AuthSession['user'] | undefined): boolean {
  return Boolean(
    user?.permissions?.[LEARNING_PERMISSIONS.exams]?.includes('update'),
  );
}

/** True when the actor may create/update competency checklists and skill items. */
export function canManageChecklists(
  user: AuthSession['user'] | undefined,
): boolean {
  return Boolean(
    user?.permissions?.[LEARNING_PERMISSIONS.checklists]?.includes('update'),
  );
}

/** True when the actor has administrative access across all trainers' practical assessments. */
export function canAdministerPracticalAssessments(
  user: AuthSession['user'] | undefined,
): boolean {
  return Boolean(
    user?.role === 'SUPER_ADMIN' ||
    user?.role === 'ADMIN' ||
    user?.permissions?.[LEARNING_PERMISSIONS.practicalAssessments]?.includes(
      'delete',
    ),
  );
}

/** True when the actor is authorized to manage/issue/revoke certificates. */
export function canManageCertificates(
  user: AuthSession['user'] | undefined,
): boolean {
  return Boolean(
    user?.role === 'SUPER_ADMIN' ||
    user?.role === 'ADMIN' ||
    user?.permissions?.[LEARNING_PERMISSIONS.certificates]?.includes(
      'create',
    ) ||
    user?.permissions?.[LEARNING_PERMISSIONS.certificates]?.includes('update'),
  );
}

/** True when the actor has global (all-school) certificate administration rights. */
export function isGlobalCertificateAdmin(
  user: AuthSession['user'] | undefined,
): boolean {
  return user?.role === 'SUPER_ADMIN' || user?.role === 'ADMIN';
}

/**
 * True when the actor may see every trainee's exam results. Staff bundles that
 * only monitor (Management) hold list access without being able to sit an exam,
 * while trainees always hold `create`.
 */
export function canViewAllExamResults(
  user: AuthSession['user'] | undefined,
): boolean {
  const attempts = user?.permissions?.[LEARNING_PERMISSIONS.examAttempts] ?? [];
  return (
    canManageExams(user) ||
    (attempts.includes('list') && !attempts.includes('create'))
  );
}

/** Same rule for lesson progress: trainees update their own, staff only read. */
export function canViewAllProgress(
  user: AuthSession['user'] | undefined,
): boolean {
  const progress = user?.permissions?.[LEARNING_PERMISSIONS.progress] ?? [];
  return (
    canManageLearning(user) ||
    canManageExams(user) ||
    (progress.includes('list') &&
      !progress.includes('create') &&
      !progress.includes('update'))
  );
}
