import {
  EnrollmentStatus,
  LearningMaterialKind,
  LicenseCategory,
  LicenseClass,
} from '../../../../prisma/generated/client';
import {
  canAccessIntroMaterials,
  canAccessMaterialKind,
  canAccessMockExams,
  canAccessOfficialTheory,
  categoriesMatch,
  materialVisibleForStatus,
} from '../../../../src/modules/learning/shared/enrollment-access';
import {
  canManageExams,
  canManageLearning,
  canManageQuestions,
  canManageResources,
  LEARNING_PERMISSIONS,
} from '../../../../src/modules/learning/shared/learning.constants';

describe('enrollment-access gates', () => {
  it('allows intro materials for registered and waiting statuses', () => {
    expect(canAccessIntroMaterials(EnrollmentStatus.REGISTERED)).toBe(true);
    expect(canAccessIntroMaterials(EnrollmentStatus.WAITING_FOR_CLASS)).toBe(
      true,
    );
    expect(canAccessOfficialTheory(EnrollmentStatus.WAITING_FOR_CLASS)).toBe(
      false,
    );
    expect(canAccessMockExams(EnrollmentStatus.WAITING_FOR_CLASS)).toBe(false);
  });

  it('allows theory and mock exams once enrolled', () => {
    for (const status of [
      EnrollmentStatus.ENROLLED,
      EnrollmentStatus.IN_TRAINING,
      EnrollmentStatus.TRAINING_COMPLETED,
      EnrollmentStatus.ELIGIBLE_FOR_NATIONAL_EXAM,
    ]) {
      expect(canAccessOfficialTheory(status)).toBe(true);
      expect(canAccessMockExams(status)).toBe(true);
      expect(
        canAccessMaterialKind(status, LearningMaterialKind.OFFICIAL_THEORY),
      ).toBe(true);
    }
  });

  it('denies cancelled enrollments from LMS material kinds', () => {
    expect(
      canAccessMaterialKind(
        EnrollmentStatus.CANCELLED,
        LearningMaterialKind.INTRO_CARD,
      ),
    ).toBe(false);
    expect(
      canAccessMaterialKind(
        EnrollmentStatus.CANCELLED,
        LearningMaterialKind.OFFICIAL_THEORY,
      ),
    ).toBe(false);
  });

  it('matches Auto/Hezeb Ande categories to B/C license classes', () => {
    expect(
      categoriesMatch(
        LicenseCategory.AUTO,
        LicenseCategory.AUTO,
        LicenseClass.B,
      ),
    ).toBe(true);
    expect(categoriesMatch(LicenseCategory.AUTO, null, LicenseClass.B)).toBe(
      true,
    );
    expect(
      categoriesMatch(
        LicenseCategory.AUTO,
        LicenseCategory.HEZEB_ANDE,
        LicenseClass.C,
      ),
    ).toBe(false);
    expect(
      categoriesMatch(LicenseCategory.HEZEB_ANDE, null, LicenseClass.C),
    ).toBe(true);
  });

  it('respects audienceStatuses and availableFromStatus on resources', () => {
    expect(
      materialVisibleForStatus(EnrollmentStatus.WAITING_FOR_CLASS, {
        materialKind: LearningMaterialKind.INTRO_CARD,
        audienceStatuses: [EnrollmentStatus.WAITING_FOR_CLASS],
      }),
    ).toBe(true);
    expect(
      materialVisibleForStatus(EnrollmentStatus.REGISTERED, {
        materialKind: LearningMaterialKind.INTRO_CARD,
        audienceStatuses: [EnrollmentStatus.WAITING_FOR_CLASS],
      }),
    ).toBe(false);
    expect(
      materialVisibleForStatus(EnrollmentStatus.ENROLLED, {
        materialKind: LearningMaterialKind.THEORY_TIP,
        availableFromStatus: EnrollmentStatus.REGISTERED,
      }),
    ).toBe(true);
  });
});

describe('theory teacher vs practical trainer permissions', () => {
  const theoryTeacher = {
    permissions: {
      [LEARNING_PERMISSIONS.courses]: ['create', 'read', 'update', 'list'],
      [LEARNING_PERMISSIONS.content]: ['create', 'read', 'update', 'list'],
      [LEARNING_PERMISSIONS.resources]: ['create', 'read', 'update', 'list'],
      [LEARNING_PERMISSIONS.questions]: [
        'create',
        'read',
        'update',
        'delete',
        'list',
      ],
      [LEARNING_PERMISSIONS.exams]: ['create', 'read', 'update', 'list'],
    },
  };

  const practicalTrainer = {
    permissions: {
      [LEARNING_PERMISSIONS.courses]: ['read', 'list'],
      [LEARNING_PERMISSIONS.content]: ['read', 'list'],
      [LEARNING_PERMISSIONS.resources]: ['read', 'list'],
      [LEARNING_PERMISSIONS.questions]: ['read', 'list'],
      [LEARNING_PERMISSIONS.exams]: ['read', 'list'],
      [LEARNING_PERMISSIONS.checklists]: ['create', 'read', 'update', 'list'],
    },
  };

  it('allows theory teachers to manage LMS materials and exams', () => {
    expect(canManageLearning(theoryTeacher as never)).toBe(true);
    expect(canManageResources(theoryTeacher as never)).toBe(true);
    expect(canManageQuestions(theoryTeacher as never)).toBe(true);
    expect(canManageExams(theoryTeacher as never)).toBe(true);
  });

  it('keeps practical trainers read-only on LMS upload and exam authorship', () => {
    expect(canManageLearning(practicalTrainer as never)).toBe(false);
    expect(canManageResources(practicalTrainer as never)).toBe(false);
    expect(canManageQuestions(practicalTrainer as never)).toBe(false);
    expect(canManageExams(practicalTrainer as never)).toBe(false);
  });
});
