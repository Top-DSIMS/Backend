import {
  EnrollmentDocumentType,
  EnrollmentStatus,
  LicenseCategory,
  LicenseClass,
} from '../../../../prisma/generated/client';

export const ENROLLMENT_RELATED_ENTITY = 'Enrollment';

/** Installment first payment as a fraction of locked price. */
export const INSTALLMENT_FIRST_FRACTION = 0.5;

/** Maximum students per training class (Feature 1). */
export const TRAINING_CLASS_CAPACITY = 25;

/** Default referral discount percent applied to the invitee enrollment. */
export const DEFAULT_REFERRAL_DISCOUNT_PERCENT = 5;

export const IDENTITY_DOCUMENT_TYPES: EnrollmentDocumentType[] = [
  EnrollmentDocumentType.NATIONAL_ID,
  EnrollmentDocumentType.FAYDA_ID,
  EnrollmentDocumentType.PASSPORT,
  EnrollmentDocumentType.BIRTH_CERTIFICATE,
];

export const REQUIRED_SUPPORTING_DOCUMENT_TYPES: EnrollmentDocumentType[] = [
  EnrollmentDocumentType.PHOTOGRAPH,
  EnrollmentDocumentType.EDUCATION_CERTIFICATE,
];

export const ENROLLMENT_STATUS_ORDER: EnrollmentStatus[] = [
  EnrollmentStatus.REGISTERED,
  EnrollmentStatus.WAITING_FOR_CLASS,
  EnrollmentStatus.ENROLLED,
  EnrollmentStatus.IN_TRAINING,
  EnrollmentStatus.TRAINING_COMPLETED,
  EnrollmentStatus.ELIGIBLE_FOR_NATIONAL_EXAM,
];

export const REGISTRAR_STATUS_TRANSITIONS: Partial<
  Record<EnrollmentStatus, EnrollmentStatus[]>
> = {
  [EnrollmentStatus.REGISTERED]: [EnrollmentStatus.CANCELLED],
  [EnrollmentStatus.WAITING_FOR_CLASS]: [EnrollmentStatus.CANCELLED],
  [EnrollmentStatus.ENROLLED]: [
    EnrollmentStatus.IN_TRAINING,
    EnrollmentStatus.CANCELLED,
  ],
  [EnrollmentStatus.IN_TRAINING]: [EnrollmentStatus.TRAINING_COMPLETED],
  [EnrollmentStatus.TRAINING_COMPLETED]: [
    EnrollmentStatus.ELIGIBLE_FOR_NATIONAL_EXAM,
  ],
};

/** LMS/fleet still use LicenseClass A–E. Map registration categories onto those. */
export function licenseClassForCategory(
  category: LicenseCategory,
): LicenseClass {
  return category === LicenseCategory.HEZEB_ANDE
    ? LicenseClass.C
    : LicenseClass.B;
}

export function categoryForLicenseClass(
  licenseClass: LicenseClass,
): LicenseCategory {
  return licenseClass === LicenseClass.C
    ? LicenseCategory.HEZEB_ANDE
    : LicenseCategory.AUTO;
}
