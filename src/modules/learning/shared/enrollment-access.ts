import {
  EnrollmentStatus,
  LearningMaterialKind,
  LicenseCategory,
  LicenseClass,
} from '../../../../prisma/generated/client';
import {
  categoryForLicenseClass,
  licenseClassForCategory,
} from '../../enrollment/shared/enrollment.constants';

export type TraineeLearningContext = {
  traineeProfileId: string;
  userId: string;
  status: EnrollmentStatus;
  licenseCategory: LicenseCategory;
  licenseClass: LicenseClass;
  enrollmentId: string;
};

const INTRO_STATUSES: EnrollmentStatus[] = [
  EnrollmentStatus.REGISTERED,
  EnrollmentStatus.WAITING_FOR_CLASS,
  EnrollmentStatus.ENROLLED,
  EnrollmentStatus.IN_TRAINING,
  EnrollmentStatus.TRAINING_COMPLETED,
  EnrollmentStatus.ELIGIBLE_FOR_NATIONAL_EXAM,
];

const THEORY_AND_EXAM_STATUSES: EnrollmentStatus[] = [
  EnrollmentStatus.ENROLLED,
  EnrollmentStatus.IN_TRAINING,
  EnrollmentStatus.TRAINING_COMPLETED,
  EnrollmentStatus.ELIGIBLE_FOR_NATIONAL_EXAM,
];

export function canAccessIntroMaterials(status: EnrollmentStatus): boolean {
  return INTRO_STATUSES.includes(status);
}

export function canAccessOfficialTheory(status: EnrollmentStatus): boolean {
  return THEORY_AND_EXAM_STATUSES.includes(status);
}

export function canAccessMockExams(status: EnrollmentStatus): boolean {
  return THEORY_AND_EXAM_STATUSES.includes(status);
}

export function canAccessMaterialKind(
  status: EnrollmentStatus,
  kind: LearningMaterialKind,
): boolean {
  if (
    kind === LearningMaterialKind.INTRO_CARD ||
    kind === LearningMaterialKind.THEORY_TIP
  ) {
    return canAccessIntroMaterials(status);
  }
  if (
    kind === LearningMaterialKind.OFFICIAL_THEORY ||
    kind === LearningMaterialKind.DOWNLOADABLE
  ) {
    return canAccessOfficialTheory(status);
  }
  return false;
}

export function materialVisibleForStatus(
  status: EnrollmentStatus,
  params: {
    materialKind: LearningMaterialKind;
    availableFromStatus?: EnrollmentStatus | null;
    audienceStatuses?: EnrollmentStatus[] | null;
  },
): boolean {
  if (!canAccessMaterialKind(status, params.materialKind)) {
    return false;
  }
  if (params.audienceStatuses && params.audienceStatuses.length > 0) {
    return params.audienceStatuses.includes(status);
  }
  if (params.availableFromStatus) {
    const order = INTRO_STATUSES;
    const fromIdx = order.indexOf(params.availableFromStatus);
    const statusIdx = order.indexOf(status);
    if (fromIdx < 0 || statusIdx < 0) return false;
    return statusIdx >= fromIdx;
  }
  return true;
}

export function categoriesMatch(
  enrollmentCategory: LicenseCategory,
  materialCategory: LicenseCategory | null | undefined,
  materialClass: LicenseClass | null | undefined,
): boolean {
  if (materialCategory) {
    return materialCategory === enrollmentCategory;
  }
  if (materialClass) {
    return categoryForLicenseClass(materialClass) === enrollmentCategory;
  }
  return true;
}

export { licenseClassForCategory, categoryForLicenseClass };
