-- Feature 1 Student Registration and Enrollment (DS-IMS_Main_Features.md)

-- CreateEnum
CREATE TYPE "LicenseCategory" AS ENUM ('AUTO', 'HEZEB_ANDE');

-- CreateEnum
CREATE TYPE "EnrollmentPaymentOption" AS ENUM ('FULL', 'INSTALLMENT');

-- CreateEnum
CREATE TYPE "TrainingClassStatus" AS ENUM ('FORMING', 'STARTED', 'COMPLETED');

-- CreateEnum
CREATE TYPE "ReferralInvitationStatus" AS ENUM ('OPEN', 'REDEEMED', 'EXPIRED', 'CANCELLED');

-- AlterEnum
ALTER TYPE "EnrollmentDocumentType" ADD VALUE IF NOT EXISTS 'FAYDA_ID';
ALTER TYPE "EnrollmentDocumentType" ADD VALUE IF NOT EXISTS 'BIRTH_CERTIFICATE';
ALTER TYPE "EnrollmentDocumentType" ADD VALUE IF NOT EXISTS 'PHOTOGRAPH';
ALTER TYPE "EnrollmentDocumentType" ADD VALUE IF NOT EXISTS 'EDUCATION_CERTIFICATE';

-- Replace EnrollmentStatus with Feature 1 lifecycle
CREATE TYPE "EnrollmentStatus_new" AS ENUM (
  'REGISTERED',
  'WAITING_FOR_CLASS',
  'ENROLLED',
  'IN_TRAINING',
  'TRAINING_COMPLETED',
  'ELIGIBLE_FOR_NATIONAL_EXAM',
  'CANCELLED'
);

ALTER TABLE "enrollments" ALTER COLUMN "status" DROP DEFAULT;
ALTER TABLE "enrollments"
  ALTER COLUMN "status" TYPE "EnrollmentStatus_new"
  USING (
    CASE "status"::text
      WHEN 'PENDING' THEN 'REGISTERED'
      WHEN 'ACTIVE' THEN 'ENROLLED'
      WHEN 'SUSPENDED' THEN 'CANCELLED'
      WHEN 'COMPLETED' THEN 'TRAINING_COMPLETED'
      WHEN 'CANCELLED' THEN 'CANCELLED'
      ELSE 'REGISTERED'
    END
  )::"EnrollmentStatus_new";

DROP TYPE "EnrollmentStatus";
ALTER TYPE "EnrollmentStatus_new" RENAME TO "EnrollmentStatus";
ALTER TABLE "enrollments" ALTER COLUMN "status" SET DEFAULT 'REGISTERED';

-- AlterTable trainee_profiles
ALTER TABLE "trainee_profiles"
  ADD COLUMN "faydaId" TEXT,
  ADD COLUMN "birthCertificateNumber" TEXT,
  ADD COLUMN "highestGrade" INTEGER;

CREATE INDEX "trainee_profiles_faydaId_idx" ON "trainee_profiles"("faydaId");

-- AlterTable training_packages
ALTER TABLE "training_packages"
  ADD COLUMN "licenseCategory" "LicenseCategory" NOT NULL DEFAULT 'AUTO';

UPDATE "training_packages"
SET "licenseCategory" = 'HEZEB_ANDE'
WHERE "licenseClass" = 'C';

CREATE INDEX "training_packages_licenseCategory_isActive_idx"
  ON "training_packages"("licenseCategory", "isActive");

-- AlterTable enrollments
ALTER TABLE "enrollments"
  ADD COLUMN "licenseCategory" "LicenseCategory" NOT NULL DEFAULT 'AUTO',
  ADD COLUMN "paymentOption" "EnrollmentPaymentOption" NOT NULL DEFAULT 'FULL',
  ADD COLUMN "lockedPrice" DECIMAL(20,4) NOT NULL DEFAULT 0,
  ADD COLUMN "discountTotal" DECIMAL(20,4) NOT NULL DEFAULT 0,
  ADD COLUMN "theoryCompletedAt" TIMESTAMP(3);

UPDATE "enrollments" e
SET
  "licenseCategory" = CASE WHEN e."licenseClass" = 'C' THEN 'HEZEB_ANDE'::"LicenseCategory" ELSE 'AUTO'::"LicenseCategory" END,
  "lockedPrice" = COALESCE(p."basePrice", 0)
FROM "training_packages" p
WHERE e."packageId" = p."id";

CREATE INDEX "enrollments_licenseCategory_idx" ON "enrollments"("licenseCategory");

-- AlterTable promo_codes: category-based eligibility
ALTER TABLE "promo_codes"
  ADD COLUMN "eligibleCategories" "LicenseCategory"[] DEFAULT ARRAY[]::"LicenseCategory"[];

ALTER TABLE "promo_codes" DROP COLUMN "eligibleClasses";

-- CreateTable
CREATE TABLE "enrollment_status_history" (
    "id" TEXT NOT NULL,
    "enrollmentId" TEXT NOT NULL,
    "fromStatus" "EnrollmentStatus",
    "toStatus" "EnrollmentStatus" NOT NULL,
    "reason" TEXT,
    "actorUserId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "enrollment_status_history_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "training_classes" (
    "id" TEXT NOT NULL,
    "referenceId" TEXT NOT NULL,
    "branchId" TEXT NOT NULL,
    "licenseCategory" "LicenseCategory" NOT NULL,
    "name" TEXT NOT NULL,
    "capacity" INTEGER NOT NULL DEFAULT 25,
    "status" "TrainingClassStatus" NOT NULL DEFAULT 'FORMING',
    "startedAt" TIMESTAMP(3),
    "completedAt" TIMESTAMP(3),
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "training_classes_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "training_class_members" (
    "id" TEXT NOT NULL,
    "trainingClassId" TEXT NOT NULL,
    "enrollmentId" TEXT NOT NULL,
    "assignedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "training_class_members_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "referral_invitations" (
    "id" TEXT NOT NULL,
    "referenceId" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "inviterUserId" TEXT NOT NULL,
    "inviteeEnrollmentId" TEXT,
    "discountType" "PromoDiscountType" NOT NULL DEFAULT 'PERCENT',
    "discountValue" DECIMAL(20,4) NOT NULL,
    "status" "ReferralInvitationStatus" NOT NULL DEFAULT 'OPEN',
    "redeemedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "referral_invitations_pkey" PRIMARY KEY ("id")
);

-- Indexes
CREATE INDEX "enrollment_status_history_enrollmentId_createdAt_idx"
  ON "enrollment_status_history"("enrollmentId", "createdAt");

CREATE UNIQUE INDEX "training_classes_referenceId_key" ON "training_classes"("referenceId");
CREATE INDEX "training_classes_branchId_licenseCategory_status_idx"
  ON "training_classes"("branchId", "licenseCategory", "status");

CREATE UNIQUE INDEX "training_class_members_enrollmentId_key" ON "training_class_members"("enrollmentId");
CREATE INDEX "training_class_members_trainingClassId_idx" ON "training_class_members"("trainingClassId");

CREATE UNIQUE INDEX "referral_invitations_referenceId_key" ON "referral_invitations"("referenceId");
CREATE UNIQUE INDEX "referral_invitations_code_key" ON "referral_invitations"("code");
CREATE UNIQUE INDEX "referral_invitations_inviteeEnrollmentId_key" ON "referral_invitations"("inviteeEnrollmentId");
CREATE INDEX "referral_invitations_inviterUserId_status_idx"
  ON "referral_invitations"("inviterUserId", "status");

-- Foreign keys
ALTER TABLE "enrollment_status_history"
  ADD CONSTRAINT "enrollment_status_history_enrollmentId_fkey"
  FOREIGN KEY ("enrollmentId") REFERENCES "enrollments"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "enrollment_status_history"
  ADD CONSTRAINT "enrollment_status_history_actorUserId_fkey"
  FOREIGN KEY ("actorUserId") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "training_classes"
  ADD CONSTRAINT "training_classes_branchId_fkey"
  FOREIGN KEY ("branchId") REFERENCES "branches"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "training_classes"
  ADD CONSTRAINT "training_classes_createdById_fkey"
  FOREIGN KEY ("createdById") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "training_class_members"
  ADD CONSTRAINT "training_class_members_trainingClassId_fkey"
  FOREIGN KEY ("trainingClassId") REFERENCES "training_classes"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "training_class_members"
  ADD CONSTRAINT "training_class_members_enrollmentId_fkey"
  FOREIGN KEY ("enrollmentId") REFERENCES "enrollments"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "referral_invitations"
  ADD CONSTRAINT "referral_invitations_inviterUserId_fkey"
  FOREIGN KEY ("inviterUserId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "referral_invitations"
  ADD CONSTRAINT "referral_invitations_inviteeEnrollmentId_fkey"
  FOREIGN KEY ("inviteeEnrollmentId") REFERENCES "enrollments"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Seed initial history rows for existing enrollments
INSERT INTO "enrollment_status_history" ("id", "enrollmentId", "fromStatus", "toStatus", "reason", "createdAt")
SELECT md5(random()::text || e."id" || clock_timestamp()::text), e."id", NULL, e."status", 'Migrated to Feature 1 enrollment statuses', CURRENT_TIMESTAMP
FROM "enrollments" e;
