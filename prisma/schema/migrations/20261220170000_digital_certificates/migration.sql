-- AlterEnum
ALTER TYPE "CertificateStatus" ADD VALUE IF NOT EXISTS 'EXPIRED';

-- AlterTable
ALTER TABLE "certificates"
    ADD COLUMN "verificationToken" TEXT NOT NULL,
    ADD COLUMN "verificationUrl" TEXT,
    ADD COLUMN "branchId" TEXT,
    ADD COLUMN "licenseClass" "LicenseClass",
    ADD COLUMN "expiresAt" TIMESTAMP(3),
    ADD COLUMN "revokedById" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "certificates_verificationToken_key" ON "certificates"("verificationToken");

-- CreateIndex
CREATE INDEX "certificates_branchId_status_idx" ON "certificates"("branchId", "status");

-- Partial unique index: prevent duplicate active ISSUED certificate for the same trainee and course
CREATE UNIQUE INDEX "certificates_active_trainee_course_idx"
    ON "certificates"("traineeProfileId", "courseId")
    WHERE "status" = 'ISSUED' AND "courseId" IS NOT NULL;

-- AddForeignKey
ALTER TABLE "certificates" ADD CONSTRAINT "certificates_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "branches"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "certificates" ADD CONSTRAINT "certificates_revokedById_fkey" FOREIGN KEY ("revokedById") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;
