-- CreateEnum
DO $$ BEGIN
  CREATE TYPE "LicenseCategory" AS ENUM ('AUTO', 'HEZEB_ANDE');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

-- CreateEnum
CREATE TYPE "PracticalAttendanceStatus" AS ENUM ('PENDING', 'PRESENT', 'LATE', 'ABSENT', 'EARLY_TERMINATION', 'INCOMPLETE', 'COMPLETED');

-- CreateEnum
CREATE TYPE "LocationVerificationStatus" AS ENUM ('VERIFIED', 'OUT_OF_RANGE', 'UNAVAILABLE', 'DENIED');

-- CreateEnum
CREATE TYPE "RescheduleRequestStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "AttendanceCorrectionStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED');

-- CreateEnum
CREATE TYPE "TrainerDocumentType" AS ENUM ('DRIVING_LICENSE', 'INSTRUCTOR_PERMIT', 'QUALIFICATION', 'MEDICAL', 'OTHER');

-- CreateEnum
CREATE TYPE "TrainerUnavailabilityType" AS ENUM ('BREAK', 'UNAVAILABLE', 'LEAVE');

-- CreateEnum
CREATE TYPE "SchedulingHistoryAction" AS ENUM ('CREATED', 'ASSIGNED', 'REASSIGNED', 'RESCHEDULE_REQUESTED', 'RESCHEDULE_APPROVED', 'RESCHEDULE_REJECTED', 'CANCELLED', 'VEHICLE_REPLACED', 'EARLY_TERMINATED', 'CHECKED_IN', 'COMPLETED');

-- AlterTable
ALTER TABLE "trainer_profiles" ADD COLUMN     "branchId" TEXT,
ADD COLUMN     "employmentType" TEXT,
ADD COLUMN     "hireDate" TIMESTAMP(3),
ADD COLUMN     "isActive" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "licenseCategory" "LicenseCategory",
ADD COLUMN     "licenseExpiresAt" TIMESTAMP(3),
ADD COLUMN     "licenseNumber" TEXT,
ADD COLUMN     "qualifications" TEXT;

-- AlterTable
ALTER TABLE "training_sessions" ADD COLUMN     "branchId" TEXT,
ADD COLUMN     "cancellationReason" TEXT,
ADD COLUMN     "cancelledAt" TIMESTAMP(3),
ADD COLUMN     "cancelledById" TEXT,
ADD COLUMN     "enrollmentId" TEXT,
ADD COLUMN     "licenseClass" "LicenseClass",
ADD COLUMN     "notes" TEXT,
ADD COLUMN     "terminatedById" TEXT,
ADD COLUMN     "terminatedEarlyAt" TIMESTAMP(3),
ADD COLUMN     "terminationReason" TEXT;

-- AlterTable
ALTER TABLE "waitlist_entries" ADD COLUMN     "assignedSessionId" TEXT,
ADD COLUMN     "branchId" TEXT,
ADD COLUMN     "licenseClass" "LicenseClass",
ADD COLUMN     "notes" TEXT,
ADD COLUMN     "preferredEndAt" TIMESTAMP(3),
ADD COLUMN     "preferredStartAt" TIMESTAMP(3),
ALTER COLUMN "slotId" DROP NOT NULL;

-- DropTable

-- CreateTable
CREATE TABLE "qr_code_tokens" (
    "id" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "sessionId" TEXT NOT NULL,
    "traineeUserId" TEXT NOT NULL,
    "trainerUserId" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "usedForCheckInAt" TIMESTAMP(3),
    "usedForCheckOutAt" TIMESTAMP(3),
    "revokedAt" TIMESTAMP(3),
    "createdById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "qr_code_tokens_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "attendance_records" (
    "id" TEXT NOT NULL,
    "referenceId" TEXT NOT NULL,
    "sessionId" TEXT NOT NULL,
    "traineeUserId" TEXT NOT NULL,
    "trainerUserId" TEXT NOT NULL,
    "scheduledStartAt" TIMESTAMP(3) NOT NULL,
    "scheduledEndAt" TIMESTAMP(3) NOT NULL,
    "checkInAt" TIMESTAMP(3),
    "checkOutAt" TIMESTAMP(3),
    "actualDurationMin" INTEGER,
    "lateMinutes" INTEGER NOT NULL DEFAULT 0,
    "status" "PracticalAttendanceStatus" NOT NULL DEFAULT 'PENDING',
    "studentCheckInLat" DECIMAL(10,7),
    "studentCheckInLng" DECIMAL(10,7),
    "studentCheckOutLat" DECIMAL(10,7),
    "studentCheckOutLng" DECIMAL(10,7),
    "studentLocationStatus" "LocationVerificationStatus",
    "trainerCheckInLat" DECIMAL(10,7),
    "trainerCheckInLng" DECIMAL(10,7),
    "trainerLocationStatus" "LocationVerificationStatus",
    "isEarlyTermination" BOOLEAN NOT NULL DEFAULT false,
    "earlyTerminationReason" TEXT,
    "earlyTerminatedAt" TIMESTAMP(3),
    "earlyTerminatedById" TEXT,
    "remarks" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "attendance_records_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "attendance_correction_requests" (
    "id" TEXT NOT NULL,
    "referenceId" TEXT NOT NULL,
    "attendanceRecordId" TEXT NOT NULL,
    "requestedById" TEXT NOT NULL,
    "reason" TEXT NOT NULL,
    "requestedStatus" "PracticalAttendanceStatus",
    "requestedCheckInAt" TIMESTAMP(3),
    "requestedCheckOutAt" TIMESTAMP(3),
    "requestedRemarks" TEXT,
    "originalSnapshotJson" JSONB NOT NULL,
    "status" "AttendanceCorrectionStatus" NOT NULL DEFAULT 'PENDING',
    "reviewedById" TEXT,
    "reviewedAt" TIMESTAMP(3),
    "reviewNotes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "attendance_correction_requests_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "trainer_documents" (
    "id" TEXT NOT NULL,
    "referenceId" TEXT NOT NULL,
    "trainerProfileId" TEXT NOT NULL,
    "documentId" TEXT,
    "documentType" "TrainerDocumentType" NOT NULL,
    "title" TEXT NOT NULL,
    "number" TEXT,
    "issuedAt" TIMESTAMP(3),
    "expiresAt" TIMESTAMP(3),
    "fileUrl" TEXT,
    "verificationStatus" "DocumentVerificationStatus" NOT NULL DEFAULT 'PENDING',
    "verifiedById" TEXT,
    "verifiedAt" TIMESTAMP(3),
    "rejectionReason" TEXT,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "trainer_documents_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "trainee_availability" (
    "id" TEXT NOT NULL,
    "traineeProfileId" TEXT NOT NULL,
    "dayOfWeek" INTEGER NOT NULL,
    "startTime" TEXT NOT NULL,
    "endTime" TEXT NOT NULL,
    "isAvailable" BOOLEAN NOT NULL DEFAULT true,
    "effectiveFrom" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "effectiveUntil" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "trainee_availability_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "trainer_unavailable_periods" (
    "id" TEXT NOT NULL,
    "trainerProfileId" TEXT NOT NULL,
    "type" "TrainerUnavailabilityType" NOT NULL DEFAULT 'UNAVAILABLE',
    "startAt" TIMESTAMP(3) NOT NULL,
    "endAt" TIMESTAMP(3) NOT NULL,
    "reason" TEXT,
    "isApproved" BOOLEAN NOT NULL DEFAULT true,
    "approvedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "trainer_unavailable_periods_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "session_reschedule_requests" (
    "id" TEXT NOT NULL,
    "referenceId" TEXT NOT NULL,
    "sessionId" TEXT NOT NULL,
    "requestedById" TEXT NOT NULL,
    "requestedStartAt" TIMESTAMP(3) NOT NULL,
    "requestedEndAt" TIMESTAMP(3) NOT NULL,
    "requestedTrainerUserId" TEXT,
    "requestedVehicleId" TEXT,
    "reason" TEXT NOT NULL,
    "status" "RescheduleRequestStatus" NOT NULL DEFAULT 'PENDING',
    "reviewedById" TEXT,
    "reviewedAt" TIMESTAMP(3),
    "reviewNotes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "session_reschedule_requests_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "scheduling_history" (
    "id" TEXT NOT NULL,
    "sessionId" TEXT NOT NULL,
    "action" "SchedulingHistoryAction" NOT NULL,
    "actorUserId" TEXT,
    "previousDataJson" JSONB,
    "newDataJson" JSONB,
    "reason" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "scheduling_history_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FeatureFlag" (
    "id" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "enabled" BOOLEAN NOT NULL DEFAULT false,
    "targetingJson" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "FeatureFlag_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "qr_code_tokens_tokenHash_key" ON "qr_code_tokens"("tokenHash");

-- CreateIndex
CREATE INDEX "qr_code_tokens_sessionId_traineeUserId_idx" ON "qr_code_tokens"("sessionId", "traineeUserId");

-- CreateIndex
CREATE INDEX "qr_code_tokens_expiresAt_idx" ON "qr_code_tokens"("expiresAt");

-- CreateIndex
CREATE UNIQUE INDEX "attendance_records_referenceId_key" ON "attendance_records"("referenceId");

-- CreateIndex
CREATE UNIQUE INDEX "attendance_records_sessionId_key" ON "attendance_records"("sessionId");

-- CreateIndex
CREATE INDEX "attendance_records_traineeUserId_scheduledStartAt_idx" ON "attendance_records"("traineeUserId", "scheduledStartAt");

-- CreateIndex
CREATE INDEX "attendance_records_trainerUserId_scheduledStartAt_idx" ON "attendance_records"("trainerUserId", "scheduledStartAt");

-- CreateIndex
CREATE INDEX "attendance_records_status_idx" ON "attendance_records"("status");

-- CreateIndex
CREATE UNIQUE INDEX "attendance_correction_requests_referenceId_key" ON "attendance_correction_requests"("referenceId");

-- CreateIndex
CREATE INDEX "attendance_correction_requests_attendanceRecordId_status_idx" ON "attendance_correction_requests"("attendanceRecordId", "status");

-- CreateIndex
CREATE INDEX "attendance_correction_requests_status_idx" ON "attendance_correction_requests"("status");

-- CreateIndex
CREATE UNIQUE INDEX "trainer_documents_referenceId_key" ON "trainer_documents"("referenceId");

-- CreateIndex
CREATE INDEX "trainer_documents_trainerProfileId_documentType_idx" ON "trainer_documents"("trainerProfileId", "documentType");

-- CreateIndex
CREATE INDEX "trainer_documents_verificationStatus_idx" ON "trainer_documents"("verificationStatus");

-- CreateIndex
CREATE INDEX "trainer_documents_expiresAt_idx" ON "trainer_documents"("expiresAt");

-- CreateIndex
CREATE INDEX "trainer_documents_deletedAt_idx" ON "trainer_documents"("deletedAt");

-- CreateIndex
CREATE INDEX "trainee_availability_traineeProfileId_dayOfWeek_idx" ON "trainee_availability"("traineeProfileId", "dayOfWeek");

-- CreateIndex
CREATE INDEX "trainer_unavailable_periods_trainerProfileId_startAt_endAt_idx" ON "trainer_unavailable_periods"("trainerProfileId", "startAt", "endAt");

-- CreateIndex
CREATE UNIQUE INDEX "session_reschedule_requests_referenceId_key" ON "session_reschedule_requests"("referenceId");

-- CreateIndex
CREATE INDEX "session_reschedule_requests_sessionId_status_idx" ON "session_reschedule_requests"("sessionId", "status");

-- CreateIndex
CREATE INDEX "session_reschedule_requests_requestedById_idx" ON "session_reschedule_requests"("requestedById");

-- CreateIndex
CREATE INDEX "session_reschedule_requests_status_idx" ON "session_reschedule_requests"("status");

-- CreateIndex
CREATE INDEX "scheduling_history_sessionId_createdAt_idx" ON "scheduling_history"("sessionId", "createdAt");

-- CreateIndex
CREATE INDEX "scheduling_history_action_idx" ON "scheduling_history"("action");

-- CreateIndex
CREATE UNIQUE INDEX "FeatureFlag_key_key" ON "FeatureFlag"("key");

-- CreateIndex
CREATE INDEX "trainer_profiles_branchId_idx" ON "trainer_profiles"("branchId");

-- CreateIndex
CREATE INDEX "trainer_profiles_isActive_idx" ON "trainer_profiles"("isActive");

-- CreateIndex
CREATE INDEX "training_sessions_branchId_startAt_idx" ON "training_sessions"("branchId", "startAt");

-- CreateIndex
CREATE INDEX "training_sessions_enrollmentId_idx" ON "training_sessions"("enrollmentId");

-- CreateIndex
CREATE INDEX "waitlist_entries_branchId_licenseClass_status_idx" ON "waitlist_entries"("branchId", "licenseClass", "status");

-- AddForeignKey
ALTER TABLE "qr_code_tokens" ADD CONSTRAINT "qr_code_tokens_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "training_sessions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "qr_code_tokens" ADD CONSTRAINT "qr_code_tokens_traineeUserId_fkey" FOREIGN KEY ("traineeUserId") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "qr_code_tokens" ADD CONSTRAINT "qr_code_tokens_trainerUserId_fkey" FOREIGN KEY ("trainerUserId") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "qr_code_tokens" ADD CONSTRAINT "qr_code_tokens_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "attendance_records" ADD CONSTRAINT "attendance_records_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "training_sessions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "attendance_records" ADD CONSTRAINT "attendance_records_traineeUserId_fkey" FOREIGN KEY ("traineeUserId") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "attendance_records" ADD CONSTRAINT "attendance_records_trainerUserId_fkey" FOREIGN KEY ("trainerUserId") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "attendance_correction_requests" ADD CONSTRAINT "attendance_correction_requests_attendanceRecordId_fkey" FOREIGN KEY ("attendanceRecordId") REFERENCES "attendance_records"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "attendance_correction_requests" ADD CONSTRAINT "attendance_correction_requests_requestedById_fkey" FOREIGN KEY ("requestedById") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "attendance_correction_requests" ADD CONSTRAINT "attendance_correction_requests_reviewedById_fkey" FOREIGN KEY ("reviewedById") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "waitlist_entries" ADD CONSTRAINT "waitlist_entries_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "branches"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "waitlist_entries" ADD CONSTRAINT "waitlist_entries_assignedSessionId_fkey" FOREIGN KEY ("assignedSessionId") REFERENCES "training_sessions"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "trainer_profiles" ADD CONSTRAINT "trainer_profiles_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "branches"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "trainer_documents" ADD CONSTRAINT "trainer_documents_trainerProfileId_fkey" FOREIGN KEY ("trainerProfileId") REFERENCES "trainer_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "trainer_documents" ADD CONSTRAINT "trainer_documents_verifiedById_fkey" FOREIGN KEY ("verifiedById") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "trainee_availability" ADD CONSTRAINT "trainee_availability_traineeProfileId_fkey" FOREIGN KEY ("traineeProfileId") REFERENCES "trainee_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "training_sessions" ADD CONSTRAINT "training_sessions_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "branches"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "training_sessions" ADD CONSTRAINT "training_sessions_enrollmentId_fkey" FOREIGN KEY ("enrollmentId") REFERENCES "enrollments"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "training_sessions" ADD CONSTRAINT "training_sessions_cancelledById_fkey" FOREIGN KEY ("cancelledById") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "trainer_unavailable_periods" ADD CONSTRAINT "trainer_unavailable_periods_trainerProfileId_fkey" FOREIGN KEY ("trainerProfileId") REFERENCES "trainer_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "trainer_unavailable_periods" ADD CONSTRAINT "trainer_unavailable_periods_approvedById_fkey" FOREIGN KEY ("approvedById") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "session_reschedule_requests" ADD CONSTRAINT "session_reschedule_requests_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "training_sessions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "session_reschedule_requests" ADD CONSTRAINT "session_reschedule_requests_requestedById_fkey" FOREIGN KEY ("requestedById") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "session_reschedule_requests" ADD CONSTRAINT "session_reschedule_requests_reviewedById_fkey" FOREIGN KEY ("reviewedById") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "scheduling_history" ADD CONSTRAINT "scheduling_history_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "training_sessions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "scheduling_history" ADD CONSTRAINT "scheduling_history_actorUserId_fkey" FOREIGN KEY ("actorUserId") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- RenameIndex
ALTER INDEX "financial_transaction_settlementEntityType_settlementEntityId_i" RENAME TO "financial_transaction_settlementEntityType_settlementEntity_idx";

