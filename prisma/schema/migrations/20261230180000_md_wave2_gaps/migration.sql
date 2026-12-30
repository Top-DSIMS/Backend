-- LMS resource progress, maintenance/accident inspection evidence
CREATE TABLE IF NOT EXISTS "resource_progress" (
  "id" TEXT NOT NULL,
  "resourceId" TEXT NOT NULL,
  "traineeProfileId" TEXT NOT NULL,
  "accessedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "downloadedAt" TIMESTAMP(3),
  "completedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "resource_progress_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "resource_progress_resourceId_traineeProfileId_key"
  ON "resource_progress"("resourceId", "traineeProfileId");
CREATE INDEX IF NOT EXISTS "resource_progress_traineeProfileId_idx"
  ON "resource_progress"("traineeProfileId");

ALTER TABLE "resource_progress"
  ADD CONSTRAINT "resource_progress_resourceId_fkey"
  FOREIGN KEY ("resourceId") REFERENCES "resource_library_items"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "resource_progress"
  ADD CONSTRAINT "resource_progress_traineeProfileId_fkey"
  FOREIGN KEY ("traineeProfileId") REFERENCES "trainee_profiles"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "work_orders"
  ADD COLUMN IF NOT EXISTS "inspectionNotes" TEXT,
  ADD COLUMN IF NOT EXISTS "inspectedAt" TIMESTAMP(3),
  ADD COLUMN IF NOT EXISTS "inspectedById" TEXT;

ALTER TABLE "accident_reports"
  ADD COLUMN IF NOT EXISTS "inspectionNotes" TEXT,
  ADD COLUMN IF NOT EXISTS "inspectedAt" TIMESTAMP(3),
  ADD COLUMN IF NOT EXISTS "inspectedById" TEXT;
