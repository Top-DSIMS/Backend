import {
  DocumentVerificationStatus,
  EnrollmentDocumentType,
  EnrollmentPaymentOption,
  EnrollmentStatus,
  LicenseCategory,
  PromoDiscountType,
} from '../../../../prisma/generated/client';
import {
  REGISTRAR_STATUS_TRANSITIONS,
  TRAINING_CLASS_CAPACITY,
} from '../../../../src/modules/enrollment/shared/enrollment.constants';
import {
  applyDiscount,
  applyPricingFormula,
  assertEducationGrade,
  assertIdentityDocumentRules,
  classHasCapacity,
  firstPaymentAmount,
  remainingPaymentAmount,
  requiredDocumentsSatisfied,
  rollupRequiredDocumentsStatus,
} from '../../../../src/modules/enrollment/shared/enrollment.rules';

describe('Feature 1 enrollment rules', () => {
  it('accepts exactly one identity document type', () => {
    expect(() =>
      assertIdentityDocumentRules([
        { documentType: EnrollmentDocumentType.NATIONAL_ID },
      ]),
    ).not.toThrow();
    expect(() =>
      assertIdentityDocumentRules(
        [{ documentType: EnrollmentDocumentType.NATIONAL_ID }],
        EnrollmentDocumentType.PASSPORT,
      ),
    ).toThrow(/Exactly one identity document/);
    expect(() =>
      assertIdentityDocumentRules(
        [
          {
            documentType: EnrollmentDocumentType.NATIONAL_ID,
            status: DocumentVerificationStatus.REJECTED,
          },
        ],
        EnrollmentDocumentType.FAYDA_ID,
      ),
    ).not.toThrow();
  });

  it('does not keep enrollment documents rejected after a replacement identity is approved', () => {
    const docs = [
      {
        documentType: EnrollmentDocumentType.NATIONAL_ID,
        status: DocumentVerificationStatus.REJECTED,
      },
      {
        documentType: EnrollmentDocumentType.FAYDA_ID,
        status: DocumentVerificationStatus.APPROVED,
      },
      {
        documentType: EnrollmentDocumentType.PHOTOGRAPH,
        status: DocumentVerificationStatus.APPROVED,
      },
      {
        documentType: EnrollmentDocumentType.EDUCATION_CERTIFICATE,
        status: DocumentVerificationStatus.APPROVED,
      },
    ];
    expect(requiredDocumentsSatisfied(docs)).toBe(true);
    expect(rollupRequiredDocumentsStatus(docs)).toBe(
      DocumentVerificationStatus.APPROVED,
    );
  });

  it('requires identity, photograph, and education certificate to be approved', () => {
    const pending = [
      {
        documentType: EnrollmentDocumentType.FAYDA_ID,
        status: DocumentVerificationStatus.APPROVED,
      },
      {
        documentType: EnrollmentDocumentType.PHOTOGRAPH,
        status: DocumentVerificationStatus.PENDING,
      },
      {
        documentType: EnrollmentDocumentType.EDUCATION_CERTIFICATE,
        status: DocumentVerificationStatus.APPROVED,
      },
    ];
    expect(requiredDocumentsSatisfied(pending)).toBe(false);
    expect(rollupRequiredDocumentsStatus(pending)).toBe(
      DocumentVerificationStatus.PENDING,
    );

    const approved = pending.map((d) => ({
      ...d,
      status: DocumentVerificationStatus.APPROVED,
    }));
    expect(requiredDocumentsSatisfied(approved)).toBe(true);
    expect(rollupRequiredDocumentsStatus(approved)).toBe(
      DocumentVerificationStatus.APPROVED,
    );
  });

  it('enforces Auto Grade 4 and Hezeb Ande above Grade 10', () => {
    expect(() => assertEducationGrade(LicenseCategory.AUTO, 4)).not.toThrow();
    expect(() => assertEducationGrade(LicenseCategory.AUTO, 3)).toThrow(
      /Grade 4/,
    );
    expect(() =>
      assertEducationGrade(LicenseCategory.HEZEB_ANDE, 11),
    ).not.toThrow();
    expect(() => assertEducationGrade(LicenseCategory.HEZEB_ANDE, 10)).toThrow(
      /above Grade 10/,
    );
  });

  it('applies pricing formula then promo and referral discounts', () => {
    const priced = applyPricingFormula(10000, { multiplier: 1.1 });
    expect(priced).toBe(11000);
    const promo = applyDiscount(priced, PromoDiscountType.PERCENT, 10);
    expect(promo.discounted).toBe(9900);
    const referral = applyDiscount(
      promo.discounted,
      PromoDiscountType.FIXED,
      400,
    );
    expect(referral.discounted).toBe(9500);
  });

  it('calculates FULL and 50/50 installment amounts', () => {
    expect(firstPaymentAmount(15000, EnrollmentPaymentOption.FULL)).toBe(15000);
    expect(firstPaymentAmount(15000, EnrollmentPaymentOption.INSTALLMENT)).toBe(
      7500,
    );
    expect(
      remainingPaymentAmount(15000, EnrollmentPaymentOption.INSTALLMENT, 7500),
    ).toBe(7500);
    expect(
      remainingPaymentAmount(15000, EnrollmentPaymentOption.INSTALLMENT, 15000),
    ).toBe(0);
    expect(
      remainingPaymentAmount(15000, EnrollmentPaymentOption.FULL, 15000),
    ).toBe(0);
  });

  it('rejects the 26th student in a class of 25', () => {
    expect(classHasCapacity(24, TRAINING_CLASS_CAPACITY)).toBe(true);
    expect(classHasCapacity(25, TRAINING_CLASS_CAPACITY)).toBe(false);
  });

  it('allows registrar transitions through training completed to eligible', () => {
    expect(REGISTRAR_STATUS_TRANSITIONS[EnrollmentStatus.ENROLLED]).toContain(
      EnrollmentStatus.IN_TRAINING,
    );
    expect(
      REGISTRAR_STATUS_TRANSITIONS[EnrollmentStatus.IN_TRAINING],
    ).toContain(EnrollmentStatus.TRAINING_COMPLETED);
    expect(
      REGISTRAR_STATUS_TRANSITIONS[EnrollmentStatus.TRAINING_COMPLETED],
    ).toContain(EnrollmentStatus.ELIGIBLE_FOR_NATIONAL_EXAM);
  });
});
