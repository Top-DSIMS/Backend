-- MD backend gaps: weekly fuel money, GPS pings, workshop fields, accident details

CREATE TYPE "FuelAllocationStatus" AS ENUM ('PENDING', 'PAID', 'CANCELLED');
CREATE TYPE "FuelTopUpStatus" AS ENUM ('SUBMITTED', 'APPROVED', 'REJECTED', 'PAID');

ALTER TABLE "work_orders" ADD COLUMN IF NOT EXISTS "workshopName" TEXT;
ALTER TABLE "work_orders" ADD COLUMN IF NOT EXISTS "serviceProvider" TEXT;

ALTER TABLE "maintenance_records" ADD COLUMN IF NOT EXISTS "workshopName" TEXT;
ALTER TABLE "maintenance_records" ADD COLUMN IF NOT EXISTS "serviceProvider" TEXT;

ALTER TABLE "accident_reports" ADD COLUMN IF NOT EXISTS "damageInfo" TEXT;
ALTER TABLE "accident_reports" ADD COLUMN IF NOT EXISTS "actionsTaken" TEXT;

CREATE TABLE "fuel_weekly_allocations" (
  "id" TEXT NOT NULL,
  "referenceId" TEXT NOT NULL,
  "trainerUserId" TEXT NOT NULL,
  "weekStart" TIMESTAMP(3) NOT NULL,
  "weekEnd" TIMESTAMP(3) NOT NULL,
  "traineeCount" INTEGER NOT NULL,
  "amountPerTrainee" DECIMAL(20,4) NOT NULL,
  "allocatedAmount" DECIMAL(20,4) NOT NULL,
  "spentAmount" DECIMAL(20,4) NOT NULL DEFAULT 0,
  "remainingAmount" DECIMAL(20,4) NOT NULL,
  "currencyCode" TEXT NOT NULL DEFAULT 'ETB',
  "telebirrReference" TEXT,
  "status" "FuelAllocationStatus" NOT NULL DEFAULT 'PENDING',
  "paidAt" TIMESTAMP(3),
  "createdById" TEXT,
  "notes" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "fuel_weekly_allocations_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "fuel_weekly_allocations_referenceId_key" UNIQUE ("referenceId"),
  CONSTRAINT "fuel_weekly_allocations_trainer_week_key" UNIQUE ("trainerUserId", "weekStart"),
  CONSTRAINT "fuel_weekly_allocations_trainerUserId_fkey" FOREIGN KEY ("trainerUserId") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "fuel_weekly_allocations_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE
);
CREATE INDEX "fuel_weekly_allocations_weekStart_status_idx" ON "fuel_weekly_allocations"("weekStart", "status");

CREATE TABLE "fuel_topup_requests" (
  "id" TEXT NOT NULL,
  "referenceId" TEXT NOT NULL,
  "allocationId" TEXT NOT NULL,
  "trainerUserId" TEXT NOT NULL,
  "vehicleId" TEXT,
  "requestedAmount" DECIMAL(20,4) NOT NULL,
  "reason" TEXT NOT NULL,
  "status" "FuelTopUpStatus" NOT NULL DEFAULT 'SUBMITTED',
  "reviewedById" TEXT,
  "reviewedAt" TIMESTAMP(3),
  "reviewNote" TEXT,
  "telebirrReference" TEXT,
  "paidAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "fuel_topup_requests_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "fuel_topup_requests_referenceId_key" UNIQUE ("referenceId"),
  CONSTRAINT "fuel_topup_requests_allocationId_fkey" FOREIGN KEY ("allocationId") REFERENCES "fuel_weekly_allocations"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "fuel_topup_requests_trainerUserId_fkey" FOREIGN KEY ("trainerUserId") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "fuel_topup_requests_reviewedById_fkey" FOREIGN KEY ("reviewedById") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT "fuel_topup_requests_vehicleId_fkey" FOREIGN KEY ("vehicleId") REFERENCES "vehicles"("id") ON DELETE SET NULL ON UPDATE CASCADE
);
CREATE INDEX "fuel_topup_requests_trainerUserId_status_idx" ON "fuel_topup_requests"("trainerUserId", "status");
CREATE INDEX "fuel_topup_requests_allocationId_idx" ON "fuel_topup_requests"("allocationId");

CREATE TABLE "fuel_expenses" (
  "id" TEXT NOT NULL,
  "referenceId" TEXT NOT NULL,
  "allocationId" TEXT,
  "trainerUserId" TEXT NOT NULL,
  "vehicleId" TEXT,
  "amount" DECIMAL(20,4) NOT NULL,
  "liters" DECIMAL(12,3),
  "description" TEXT,
  "receiptUrl" TEXT,
  "spentAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "fuel_expenses_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "fuel_expenses_referenceId_key" UNIQUE ("referenceId"),
  CONSTRAINT "fuel_expenses_allocationId_fkey" FOREIGN KEY ("allocationId") REFERENCES "fuel_weekly_allocations"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT "fuel_expenses_trainerUserId_fkey" FOREIGN KEY ("trainerUserId") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "fuel_expenses_vehicleId_fkey" FOREIGN KEY ("vehicleId") REFERENCES "vehicles"("id") ON DELETE SET NULL ON UPDATE CASCADE
);
CREATE INDEX "fuel_expenses_trainerUserId_spentAt_idx" ON "fuel_expenses"("trainerUserId", "spentAt");
CREATE INDEX "fuel_expenses_vehicleId_spentAt_idx" ON "fuel_expenses"("vehicleId", "spentAt");

CREATE TABLE "vehicle_location_pings" (
  "id" TEXT NOT NULL,
  "vehicleId" TEXT NOT NULL,
  "latitude" DECIMAL(10,7) NOT NULL,
  "longitude" DECIMAL(10,7) NOT NULL,
  "speedKph" DECIMAL(8,2),
  "heading" DECIMAL(6,2),
  "source" TEXT NOT NULL DEFAULT 'GPS',
  "recordedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "vehicle_location_pings_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "vehicle_location_pings_vehicleId_fkey" FOREIGN KEY ("vehicleId") REFERENCES "vehicles"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX "vehicle_location_pings_vehicleId_recordedAt_idx" ON "vehicle_location_pings"("vehicleId", "recordedAt");
