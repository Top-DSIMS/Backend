-- Feature 12: notify students about planned class starting dates
ALTER TABLE "training_classes"
  ADD COLUMN IF NOT EXISTS "plannedStartAt" TIMESTAMP(3);
