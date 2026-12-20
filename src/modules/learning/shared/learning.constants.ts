import type { AuthSession } from '../../../auth/auth.service';

/** Reference-id prefixes for human-readable LMS identifiers (SYN-<PREFIX>-#####). */
export const COURSE_REFERENCE_PREFIX = 'CRS';
export const MODULE_REFERENCE_PREFIX = 'MOD';
export const LESSON_REFERENCE_PREFIX = 'LSN';
export const QUESTION_REFERENCE_PREFIX = 'QST';
export const EXAM_REFERENCE_PREFIX = 'EXM';
export const EXAM_ATTEMPT_REFERENCE_PREFIX = 'EXA';

/** Default number of questions sampled when an exam does not set questionCount. */
export const DEFAULT_MOCK_EXAM_QUESTION_COUNT = 20;

/** Permission resources gating LMS routes. */
export const LEARNING_PERMISSIONS = {
  courses: 'learning:courses',
  content: 'learning:content',
  progress: 'learning:progress',
  questions: 'learning:questions',
  exams: 'learning:exams',
  examAttempts: 'learning:exam-attempts',
} as const;

/** True when the actor may manage (create/update/publish) course content. */
export function canManageLearning(
  user: AuthSession['user'] | undefined,
): boolean {
  return Boolean(
    user?.permissions?.[LEARNING_PERMISSIONS.courses]?.includes('update'),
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
