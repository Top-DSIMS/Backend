-- Remaining DS-IMS main-feature backend fields
ALTER TABLE "enrollments"
  ADD COLUMN IF NOT EXISTS "nationalExamResult" "NationalExamResultStatus" NOT NULL DEFAULT 'PENDING',
  ADD COLUMN IF NOT EXISTS "nationalExamAt" TIMESTAMP(3),
  ADD COLUMN IF NOT EXISTS "nationalExamScore" DECIMAL(10,2);

ALTER TABLE "vehicles"
  ADD COLUMN IF NOT EXISTS "vehicleType" TEXT;
