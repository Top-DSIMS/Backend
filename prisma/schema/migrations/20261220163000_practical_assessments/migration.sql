-- CreateEnum
CREATE TYPE "PracticalAssessmentStatus" AS ENUM ('DRAFT', 'SUBMITTED');

-- CreateTable
CREATE TABLE "competency_checklists" (
    "id" TEXT NOT NULL,
    "referenceId" TEXT NOT NULL,
    "licenseClass" "LicenseClass" NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "passThreshold" INTEGER NOT NULL DEFAULT 70,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "competency_checklists_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "practical_assessments" (
    "id" TEXT NOT NULL,
    "referenceId" TEXT NOT NULL,
    "checklistId" TEXT NOT NULL,
    "sessionId" TEXT NOT NULL,
    "traineeProfileId" TEXT NOT NULL,
    "trainerUserId" TEXT NOT NULL,
    "licenseClass" "LicenseClass" NOT NULL,
    "status" "PracticalAssessmentStatus" NOT NULL DEFAULT 'DRAFT',
    "passThreshold" INTEGER NOT NULL DEFAULT 70,
    "totalScore" INTEGER NOT NULL DEFAULT 0,
    "maxScore" INTEGER NOT NULL DEFAULT 0,
    "percentage" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "passed" BOOLEAN,
    "trainerFeedback" TEXT,
    "submittedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "practical_assessments_pkey" PRIMARY KEY ("id")
);

-- AlterTable
ALTER TABLE "skills"
    ADD COLUMN "checklistId" TEXT,
    ADD COLUMN "maxScore" INTEGER NOT NULL DEFAULT 4;

-- AlterTable
ALTER TABLE "skill_scores"
    ADD COLUMN "assessmentId" TEXT,
    ADD COLUMN "score" INTEGER,
    ADD COLUMN "maxScore" INTEGER NOT NULL DEFAULT 4,
    ADD COLUMN "isNotApplicable" BOOLEAN NOT NULL DEFAULT false,
    ALTER COLUMN "level" DROP NOT NULL;

-- CreateIndex
CREATE UNIQUE INDEX "competency_checklists_referenceId_key" ON "competency_checklists"("referenceId");

-- CreateIndex
CREATE INDEX "competency_checklists_licenseClass_isActive_idx" ON "competency_checklists"("licenseClass", "isActive");

-- CreateIndex
CREATE INDEX "skills_checklistId_isActive_sortOrder_idx" ON "skills"("checklistId", "isActive", "sortOrder");

-- CreateIndex
CREATE UNIQUE INDEX "practical_assessments_referenceId_key" ON "practical_assessments"("referenceId");

-- CreateIndex
CREATE UNIQUE INDEX "practical_assessments_sessionId_traineeProfileId_key" ON "practical_assessments"("sessionId", "traineeProfileId");

-- CreateIndex
CREATE INDEX "practical_assessments_traineeProfileId_submittedAt_idx" ON "practical_assessments"("traineeProfileId", "submittedAt");

-- CreateIndex
CREATE INDEX "practical_assessments_trainerUserId_status_idx" ON "practical_assessments"("trainerUserId", "status");

-- CreateIndex
CREATE INDEX "practical_assessments_licenseClass_status_idx" ON "practical_assessments"("licenseClass", "status");

-- CreateIndex
CREATE INDEX "practical_assessments_checklistId_idx" ON "practical_assessments"("checklistId");

-- CreateIndex
CREATE UNIQUE INDEX "skill_scores_assessmentId_skillId_key" ON "skill_scores"("assessmentId", "skillId");

-- CreateIndex
CREATE INDEX "skill_scores_assessmentId_idx" ON "skill_scores"("assessmentId");

-- AddForeignKey
ALTER TABLE "competency_checklists" ADD CONSTRAINT "competency_checklists_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "skills" ADD CONSTRAINT "skills_checklistId_fkey" FOREIGN KEY ("checklistId") REFERENCES "competency_checklists"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "practical_assessments" ADD CONSTRAINT "practical_assessments_checklistId_fkey" FOREIGN KEY ("checklistId") REFERENCES "competency_checklists"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "practical_assessments" ADD CONSTRAINT "practical_assessments_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "training_sessions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "practical_assessments" ADD CONSTRAINT "practical_assessments_traineeProfileId_fkey" FOREIGN KEY ("traineeProfileId") REFERENCES "trainee_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "practical_assessments" ADD CONSTRAINT "practical_assessments_trainerUserId_fkey" FOREIGN KEY ("trainerUserId") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "skill_scores" ADD CONSTRAINT "skill_scores_assessmentId_fkey" FOREIGN KEY ("assessmentId") REFERENCES "practical_assessments"("id") ON DELETE CASCADE ON UPDATE CASCADE;
