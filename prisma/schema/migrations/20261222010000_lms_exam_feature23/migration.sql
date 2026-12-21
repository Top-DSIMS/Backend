-- Features 2 & 3: LMS materials, theory teacher ownership, enrollment-gated access

-- CreateEnum
CREATE TYPE "LearningMaterialKind" AS ENUM (
  'INTRO_CARD',
  'THEORY_TIP',
  'OFFICIAL_THEORY',
  'DOWNLOADABLE'
);

-- AlterEnum
ALTER TYPE "DsimsOperationalRole" ADD VALUE IF NOT EXISTS 'THEORY_TEACHER';

-- AlterTable courses
ALTER TABLE "courses"
  ADD COLUMN "licenseCategory" "LicenseCategory" NOT NULL DEFAULT 'AUTO',
  ADD COLUMN "materialKind" "LearningMaterialKind" NOT NULL DEFAULT 'OFFICIAL_THEORY',
  ADD COLUMN "createdById" TEXT;

UPDATE "courses"
SET "licenseCategory" = CASE
  WHEN "licenseClass" = 'C' THEN 'HEZEB_ANDE'::"LicenseCategory"
  ELSE 'AUTO'::"LicenseCategory"
END;

CREATE INDEX "courses_licenseCategory_status_idx" ON "courses"("licenseCategory", "status");

ALTER TABLE "courses"
  ADD CONSTRAINT "courses_createdById_fkey"
  FOREIGN KEY ("createdById") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AlterTable lessons
ALTER TABLE "lessons"
  ADD COLUMN "downloadable" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "offlineFileUrl" TEXT,
  ADD COLUMN "createdById" TEXT;

ALTER TABLE "lessons"
  ADD CONSTRAINT "lessons_createdById_fkey"
  FOREIGN KEY ("createdById") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AlterTable resource_library_items
ALTER TABLE "resource_library_items"
  ADD COLUMN "licenseCategory" "LicenseCategory",
  ADD COLUMN "offlineFileUrl" TEXT,
  ADD COLUMN "downloadable" BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN "materialKind" "LearningMaterialKind" NOT NULL DEFAULT 'INTRO_CARD',
  ADD COLUMN "availableFromStatus" "EnrollmentStatus" NOT NULL DEFAULT 'REGISTERED',
  ADD COLUMN "audienceStatuses" "EnrollmentStatus"[] DEFAULT ARRAY[]::"EnrollmentStatus"[],
  ADD COLUMN "createdById" TEXT;

UPDATE "resource_library_items"
SET "licenseCategory" = CASE
  WHEN "licenseClass" = 'C' THEN 'HEZEB_ANDE'::"LicenseCategory"
  WHEN "licenseClass" IS NULL THEN NULL
  ELSE 'AUTO'::"LicenseCategory"
END;

CREATE INDEX "resource_library_items_licenseCategory_status_idx"
  ON "resource_library_items"("licenseCategory", "status");
CREATE INDEX "resource_library_items_materialKind_status_idx"
  ON "resource_library_items"("materialKind", "status");

ALTER TABLE "resource_library_items"
  ADD CONSTRAINT "resource_library_items_createdById_fkey"
  FOREIGN KEY ("createdById") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AlterTable question_bank
ALTER TABLE "question_bank"
  ADD COLUMN "licenseCategory" "LicenseCategory",
  ADD COLUMN "createdById" TEXT;

UPDATE "question_bank"
SET "licenseCategory" = CASE
  WHEN "licenseClass" = 'C' THEN 'HEZEB_ANDE'::"LicenseCategory"
  WHEN "licenseClass" IS NULL THEN NULL
  ELSE 'AUTO'::"LicenseCategory"
END;

ALTER TABLE "question_bank"
  ADD CONSTRAINT "question_bank_createdById_fkey"
  FOREIGN KEY ("createdById") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AlterTable exams
ALTER TABLE "exams"
  ADD COLUMN "licenseCategory" "LicenseCategory",
  ADD COLUMN "createdById" TEXT;

UPDATE "exams"
SET "licenseCategory" = CASE
  WHEN "licenseClass" = 'C' THEN 'HEZEB_ANDE'::"LicenseCategory"
  WHEN "licenseClass" IS NULL THEN NULL
  ELSE 'AUTO'::"LicenseCategory"
END;

CREATE INDEX "exams_licenseCategory_status_idx" ON "exams"("licenseCategory", "status");

ALTER TABLE "exams"
  ADD CONSTRAINT "exams_createdById_fkey"
  FOREIGN KEY ("createdById") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;
