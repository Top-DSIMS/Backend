import {
  DocumentVerificationStatus,
  EnrollmentDocumentType,
  EnrollmentPaymentOption,
  LicenseCategory,
  PromoDiscountType,
} from '../../../../prisma/generated/client';
import {
  IDENTITY_DOCUMENT_TYPES,
  INSTALLMENT_FIRST_FRACTION,
  REQUIRED_SUPPORTING_DOCUMENT_TYPES,
} from './enrollment.constants';

export type DocumentLike = {
  documentType: EnrollmentDocumentType;
  status: DocumentVerificationStatus;
};

export function identityDocumentsPresent(
  documents: Array<{
    documentType: EnrollmentDocumentType;
    status?: DocumentVerificationStatus;
  }>,
): EnrollmentDocumentType[] {
  return documents
    .filter((d) => d.status !== DocumentVerificationStatus.REJECTED)
    .map((d) => d.documentType)
    .filter((t) => IDENTITY_DOCUMENT_TYPES.includes(t));
}

function activeIdentityDocuments(documents: DocumentLike[]): DocumentLike[] {
  const identity = documents.filter((d) =>
    IDENTITY_DOCUMENT_TYPES.includes(d.documentType),
  );
  const live = identity.filter(
    (d) => d.status !== DocumentVerificationStatus.REJECTED,
  );
  return live.length ? live : identity;
}

export function assertIdentityDocumentRules(
  documents: Array<{
    documentType: EnrollmentDocumentType;
    status?: DocumentVerificationStatus;
  }>,
  incomingType?: EnrollmentDocumentType,
): void {
  const types = identityDocumentsPresent(documents);
  if (
    incomingType &&
    IDENTITY_DOCUMENT_TYPES.includes(incomingType) &&
    types.some((t) => t !== incomingType)
  ) {
    throw new Error(
      'Exactly one identity document is allowed (National ID, Fayda ID, Passport, or Birth certificate)',
    );
  }
  const unique = new Set(types);
  if (unique.size > 1) {
    throw new Error(
      'Exactly one identity document is allowed (National ID, Fayda ID, Passport, or Birth certificate)',
    );
  }
}

export function requiredDocumentsSatisfied(documents: DocumentLike[]): boolean {
  const identityApproved = documents.some(
    (d) =>
      IDENTITY_DOCUMENT_TYPES.includes(d.documentType) &&
      d.status === DocumentVerificationStatus.APPROVED,
  );
  const supportingApproved = REQUIRED_SUPPORTING_DOCUMENT_TYPES.every((type) =>
    documents.some(
      (d) =>
        d.documentType === type &&
        d.status === DocumentVerificationStatus.APPROVED,
    ),
  );
  return identityApproved && supportingApproved;
}

export function rollupRequiredDocumentsStatus(
  documents: DocumentLike[],
): DocumentVerificationStatus {
  if (documents.length === 0) {
    return DocumentVerificationStatus.PENDING;
  }
  const identity = activeIdentityDocuments(documents);
  const supporting = documents.filter((d) =>
    REQUIRED_SUPPORTING_DOCUMENT_TYPES.includes(d.documentType),
  );
  const required = [...identity, ...supporting];
  if (required.some((d) => d.status === DocumentVerificationStatus.REJECTED)) {
    return DocumentVerificationStatus.REJECTED;
  }
  if (requiredDocumentsSatisfied(documents)) {
    return DocumentVerificationStatus.APPROVED;
  }
  return DocumentVerificationStatus.PENDING;
}

export function assertEducationGrade(
  category: LicenseCategory,
  highestGrade: number | null | undefined,
): void {
  if (highestGrade == null) {
    throw new Error('Highest completed grade is required');
  }
  if (category === LicenseCategory.AUTO && highestGrade < 4) {
    throw new Error('Auto requires a minimum of Grade 4');
  }
  if (category === LicenseCategory.HEZEB_ANDE && highestGrade <= 10) {
    throw new Error('Hezeb Ande requires education above Grade 10');
  }
}

export function applyDiscount(
  amount: number,
  discountType: PromoDiscountType,
  discountValue: number,
): { discounted: number; discountAmount: number } {
  const raw =
    discountType === PromoDiscountType.PERCENT
      ? (amount * discountValue) / 100
      : discountValue;
  const discountAmount = Math.min(Math.max(raw, 0), amount);
  return {
    discounted: Number((amount - discountAmount).toFixed(4)),
    discountAmount: Number(discountAmount.toFixed(4)),
  };
}

export function applyPricingFormula(
  basePrice: number,
  formulaJson: unknown,
): number {
  if (!formulaJson || typeof formulaJson !== 'object') {
    return basePrice;
  }
  const formula = formulaJson as Record<string, unknown>;
  if (typeof formula.amount === 'number') {
    return formula.amount;
  }
  if (typeof formula.basePrice === 'number') {
    return formula.basePrice;
  }
  let price = basePrice;
  if (typeof formula.multiplier === 'number') {
    price *= formula.multiplier;
  }
  if (typeof formula.addOn === 'number') {
    price += formula.addOn;
  }
  return Number(price.toFixed(4));
}

export function firstPaymentAmount(
  lockedPrice: number,
  paymentOption: EnrollmentPaymentOption,
): number {
  if (paymentOption === EnrollmentPaymentOption.INSTALLMENT) {
    return Number((lockedPrice * INSTALLMENT_FIRST_FRACTION).toFixed(4));
  }
  return lockedPrice;
}

export function remainingPaymentAmount(
  lockedPrice: number,
  paymentOption: EnrollmentPaymentOption,
  paidAmount: number,
): number {
  if (paymentOption !== EnrollmentPaymentOption.INSTALLMENT) {
    return 0;
  }
  const remaining = Number(
    (lockedPrice * INSTALLMENT_FIRST_FRACTION).toFixed(4),
  );
  return paidAmount + 1e-9 >= lockedPrice ? 0 : remaining;
}

export function classHasCapacity(
  memberCount: number,
  capacity: number,
): boolean {
  return memberCount < capacity;
}
