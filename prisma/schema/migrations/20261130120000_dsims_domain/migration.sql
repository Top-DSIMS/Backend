-- CreateEnum
CREATE TYPE "DsimsOperationalRole" AS ENUM ('MANAGEMENT', 'REGISTRAR', 'TRAINER', 'TRAINEE', 'ACCOUNTANT', 'MECHANIC', 'GUARDIAN');

-- CreateEnum
CREATE TYPE "LicenseClass" AS ENUM ('A', 'B', 'C', 'D', 'E');

-- CreateEnum
CREATE TYPE "EnrollmentStatus" AS ENUM ('PENDING', 'ACTIVE', 'SUSPENDED', 'COMPLETED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "DocumentVerificationStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED');

-- CreateEnum
CREATE TYPE "EnrollmentDocumentType" AS ENUM ('EYE_MEDICAL', 'NATIONAL_ID', 'PASSPORT', 'PRIOR_LICENSE', 'GUARDIAN_CONSENT', 'OTHER');

-- CreateEnum
CREATE TYPE "PackageType" AS ENUM ('THEORY', 'PRACTICAL', 'FULL');

-- CreateEnum
CREATE TYPE "BookingStatus" AS ENUM ('CONFIRMED', 'CANCELLED', 'CONSUMED', 'NO_SHOW', 'EXPIRED');

-- CreateEnum
CREATE TYPE "WaitlistOfferStatus" AS ENUM ('WAITING', 'OFFERED', 'ACCEPTED', 'EXPIRED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "InstallmentPlanStatus" AS ENUM ('ACTIVE', 'COMPLETED', 'DEFAULTED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "InstallmentDueStatus" AS ENUM ('UPCOMING', 'DUE', 'PAID', 'OVERDUE', 'WAIVED');

-- CreateEnum
CREATE TYPE "PromoDiscountType" AS ENUM ('PERCENT', 'FIXED');

-- CreateEnum
CREATE TYPE "SessionStatus" AS ENUM ('SCHEDULED', 'CHECKED_IN', 'COMPLETED', 'CANCELLED', 'NO_SHOW', 'WEATHER_CANCELLED', 'SUBSTITUTED');

-- CreateEnum
CREATE TYPE "VehicleStatus" AS ENUM ('ACTIVE', 'OUT_OF_SERVICE', 'RETIRED');

-- CreateEnum
CREATE TYPE "VehicleSubstatus" AS ENUM ('AVAILABLE', 'NEEDS_INSPECTION', 'SERVICE_OVERDUE', 'IN_WORKSHOP', 'ACCIDENT_HOLD', 'DOCS_EXPIRED');

-- CreateEnum
CREATE TYPE "FuelType" AS ENUM ('PETROL', 'DIESEL', 'HYBRID', 'ELECTRIC', 'OTHER');

-- CreateEnum
CREATE TYPE "TransmissionType" AS ENUM ('MANUAL', 'AUTOMATIC');

-- CreateEnum
CREATE TYPE "OdometerReviewStatus" AS ENUM ('ACCEPTED', 'PENDING_REVIEW', 'REJECTED', 'SUPERSEDED');

-- CreateEnum
CREATE TYPE "VehicleHealthNote" AS ENUM ('OPERATIONAL', 'MINOR_WEAR', 'WARNING_LIGHT', 'NEEDS_INSPECTION');

-- CreateEnum
CREATE TYPE "FuelRequestStatus" AS ENUM ('DRAFT', 'SUBMITTED', 'APPROVED', 'RECEIPT_SUBMITTED', 'CLOSED', 'HELD', 'REJECTED');

-- CreateEnum
CREATE TYPE "MaintenanceType" AS ENUM ('SCHEDULED', 'CORRECTIVE', 'ACCIDENT_REPAIR', 'STATUTORY', 'TYRE');

-- CreateEnum
CREATE TYPE "WorkOrderStatus" AS ENUM ('OPENED', 'DIAGNOSED', 'APPROVED', 'IN_PROGRESS', 'COMPLETED', 'CLEARED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "AccidentSeverity" AS ENUM ('LEVEL_1', 'LEVEL_2', 'LEVEL_3');

-- CreateEnum
CREATE TYPE "AccidentReportStatus" AS ENUM ('SUBMITTED', 'UNDER_REVIEW', 'CONFIRMED', 'DISMISSED', 'CLOSED');

-- CreateEnum
CREATE TYPE "FaultParty" AS ENUM ('TRAINER', 'SHARED', 'THIRD_PARTY', 'UNAVOIDABLE_MECHANICAL');

-- CreateEnum
CREATE TYPE "SafetyReviewOutcome" AS ENUM ('CLEARED', 'CLEARED_WITH_CONDITIONS', 'REFRESHER_REQUIRED', 'SUSPENDED');

-- CreateEnum
CREATE TYPE "SkillProficiencyLevel" AS ENUM ('NOT_YET', 'DEVELOPING', 'COMPETENT', 'INDEPENDENT');

-- CreateEnum
CREATE TYPE "RoadTestItemResult" AS ENUM ('PASS', 'MINOR', 'SERIOUS');

-- CreateEnum
CREATE TYPE "RoadTestResult" AS ENUM ('PASS', 'FAIL');

-- CreateEnum
CREATE TYPE "ContentPublishStatus" AS ENUM ('DRAFT', 'APPROVED', 'PUBLISHED', 'ARCHIVED');

-- CreateEnum
CREATE TYPE "ExamAttemptStatus" AS ENUM ('IN_PROGRESS', 'SUBMITTED', 'ABANDONED', 'SCORED');

-- CreateEnum
CREATE TYPE "QuestionDifficulty" AS ENUM ('EASY', 'MEDIUM', 'HARD');

-- CreateEnum
CREATE TYPE "InspectionResult" AS ENUM ('PASS', 'FAIL');

-- CreateEnum
CREATE TYPE "CustodyStatus" AS ENUM ('ASSIGNED', 'IN_HANDOVER', 'RETURNED', 'LOST');

-- CreateEnum
CREATE TYPE "LeaveRequestStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "SupportTicketStatus" AS ENUM ('OPEN', 'IN_PROGRESS', 'OVERDUE', 'RESOLVED', 'CLOSED');

-- CreateEnum
CREATE TYPE "SupportTicketCategory" AS ENUM ('GENERAL', 'BILLING', 'SCHEDULING', 'TECHNICAL', 'SAFETY', 'OTHER');

-- CreateEnum
CREATE TYPE "VehicleDocumentType" AS ENUM ('INSURANCE', 'REGISTRATION', 'ROADWORTHINESS', 'OTHER');

-- CreateEnum
CREATE TYPE "PayrollRunStatus" AS ENUM ('DRAFT', 'PROCESSING', 'COMPLETED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "CertificateStatus" AS ENUM ('ISSUED', 'REVOKED');

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "NotificationEntityType" ADD VALUE 'ENROLLMENT';
ALTER TYPE "NotificationEntityType" ADD VALUE 'SESSION';
ALTER TYPE "NotificationEntityType" ADD VALUE 'VEHICLE';
ALTER TYPE "NotificationEntityType" ADD VALUE 'FUEL_REQUEST';
ALTER TYPE "NotificationEntityType" ADD VALUE 'ACCIDENT';
ALTER TYPE "NotificationEntityType" ADD VALUE 'WORK_ORDER';
ALTER TYPE "NotificationEntityType" ADD VALUE 'CERTIFICATE';
ALTER TYPE "NotificationEntityType" ADD VALUE 'BOOKING';
ALTER TYPE "NotificationEntityType" ADD VALUE 'MAINTENANCE';

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "ApprovalRequestEntityType" ADD VALUE 'ENROLLMENT';
ALTER TYPE "ApprovalRequestEntityType" ADD VALUE 'FUEL_REQUEST';
ALTER TYPE "ApprovalRequestEntityType" ADD VALUE 'REFUND';
ALTER TYPE "ApprovalRequestEntityType" ADD VALUE 'ACCIDENT';
ALTER TYPE "ApprovalRequestEntityType" ADD VALUE 'WORK_ORDER';
ALTER TYPE "ApprovalRequestEntityType" ADD VALUE 'LEAVE_REQUEST';
ALTER TYPE "ApprovalRequestEntityType" ADD VALUE 'SAFETY_REVIEW';

-- CreateTable
CREATE TABLE "asset_driver_assignments" (
    "id" TEXT NOT NULL,
    "referenceId" TEXT NOT NULL,
    "vehicleId" TEXT NOT NULL,
    "trainerProfileId" TEXT NOT NULL,
    "assignedDate" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "shiftPattern" TEXT,
    "handoverOdo" DECIMAL(12,2),
    "handoverPhotosJson" JSONB,
    "driverDocumentsJson" JSONB,
    "custodyStatus" "CustodyStatus" NOT NULL DEFAULT 'ASSIGNED',
    "returnedAt" TIMESTAMP(3),
    "signedByTrainer" BOOLEAN NOT NULL DEFAULT false,
    "signedByManager" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "asset_driver_assignments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "fixed_assets" (
    "id" TEXT NOT NULL,
    "referenceId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "serialNumber" TEXT,
    "assignedToUserId" TEXT,
    "inspectionDueAt" TIMESTAMP(3),
    "expiryAt" TIMESTAMP(3),
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "fixed_assets_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "employment_contracts" (
    "id" TEXT NOT NULL,
    "referenceId" TEXT NOT NULL,
    "employeeProfileId" TEXT NOT NULL,
    "startDate" TIMESTAMP(3) NOT NULL,
    "endDate" TIMESTAMP(3),
    "salaryOrRate" DECIMAL(20,4),
    "currencyCode" TEXT NOT NULL DEFAULT 'ETB',
    "probationUntil" TIMESTAMP(3),
    "terms" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "employment_contracts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "leave_requests" (
    "id" TEXT NOT NULL,
    "referenceId" TEXT NOT NULL,
    "employeeProfileId" TEXT NOT NULL,
    "startDate" TIMESTAMP(3) NOT NULL,
    "endDate" TIMESTAMP(3) NOT NULL,
    "reason" TEXT,
    "status" "LeaveRequestStatus" NOT NULL DEFAULT 'PENDING',
    "reviewedById" TEXT,
    "reviewedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "leave_requests_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "staff_credentials" (
    "id" TEXT NOT NULL,
    "referenceId" TEXT NOT NULL,
    "employeeProfileId" TEXT NOT NULL,
    "credentialType" TEXT NOT NULL,
    "number" TEXT,
    "issuedAt" TIMESTAMP(3),
    "expiresAt" TIMESTAMP(3),
    "fileUrl" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "staff_credentials_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "staff_attendance_logs" (
    "id" TEXT NOT NULL,
    "employeeProfileId" TEXT NOT NULL,
    "clockInAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "clockOutAt" TIMESTAMP(3),
    "gpsLat" DECIMAL(10,7),
    "gpsLng" DECIMAL(10,7),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "staff_attendance_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "payroll_runs" (
    "id" TEXT NOT NULL,
    "referenceId" TEXT NOT NULL,
    "branchId" TEXT,
    "month" TIMESTAMP(3) NOT NULL,
    "status" "PayrollRunStatus" NOT NULL DEFAULT 'DRAFT',
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "payroll_runs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "payslips" (
    "id" TEXT NOT NULL,
    "referenceId" TEXT NOT NULL,
    "payrollRunId" TEXT NOT NULL,
    "employeeProfileId" TEXT NOT NULL,
    "gross" DECIMAL(20,4) NOT NULL,
    "net" DECIMAL(20,4) NOT NULL,
    "componentsJson" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "payslips_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "qr_attendance_logs" (
    "id" TEXT NOT NULL,
    "referenceId" TEXT NOT NULL,
    "sessionId" TEXT NOT NULL,
    "traineeUserId" TEXT NOT NULL,
    "trainerUserId" TEXT NOT NULL,
    "qrToken" TEXT NOT NULL,
    "gpsLat" DECIMAL(10,7),
    "gpsLng" DECIMAL(10,7),
    "gpsAccuracyM" DECIMAL(10,2),
    "withinGeofence" BOOLEAN,
    "deviceId" TEXT,
    "isManual" BOOLEAN NOT NULL DEFAULT false,
    "scannedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "checkoutAt" TIMESTAMP(3),
    "checkoutLat" DECIMAL(10,7),
    "checkoutLng" DECIMAL(10,7),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "qr_attendance_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "pre_trip_inspections" (
    "id" TEXT NOT NULL,
    "referenceId" TEXT NOT NULL,
    "sessionId" TEXT NOT NULL,
    "vehicleId" TEXT NOT NULL,
    "inspectorId" TEXT NOT NULL,
    "overallResult" "InspectionResult" NOT NULL,
    "notes" TEXT,
    "inspectedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "pre_trip_inspections_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "post_trip_inspections" (
    "id" TEXT NOT NULL,
    "referenceId" TEXT NOT NULL,
    "sessionId" TEXT NOT NULL,
    "vehicleId" TEXT NOT NULL,
    "inspectorId" TEXT NOT NULL,
    "overallResult" "InspectionResult" NOT NULL,
    "notes" TEXT,
    "inspectedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "post_trip_inspections_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "inspection_items" (
    "id" TEXT NOT NULL,
    "preTripInspectionId" TEXT,
    "postTripInspectionId" TEXT,
    "itemKey" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "result" "InspectionResult" NOT NULL,
    "isCritical" BOOLEAN NOT NULL DEFAULT false,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "inspection_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "certificates" (
    "id" TEXT NOT NULL,
    "referenceId" TEXT NOT NULL,
    "number" TEXT NOT NULL,
    "traineeProfileId" TEXT NOT NULL,
    "courseId" TEXT,
    "status" "CertificateStatus" NOT NULL DEFAULT 'ISSUED',
    "qrPayload" TEXT,
    "issuedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "revokedAt" TIMESTAMP(3),
    "revokeReason" TEXT,
    "issuedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "certificates_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "certificate_verification_logs" (
    "id" TEXT NOT NULL,
    "certificateId" TEXT NOT NULL,
    "verifiedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "ip" TEXT,
    "userAgent" TEXT,
    "result" TEXT NOT NULL,

    CONSTRAINT "certificate_verification_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "skills" (
    "id" TEXT NOT NULL,
    "referenceId" TEXT NOT NULL,
    "licenseClass" "LicenseClass" NOT NULL,
    "skillGroup" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "skills_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "skill_scores" (
    "id" TEXT NOT NULL,
    "referenceId" TEXT NOT NULL,
    "sessionId" TEXT NOT NULL,
    "traineeProfileId" TEXT NOT NULL,
    "skillId" TEXT NOT NULL,
    "level" "SkillProficiencyLevel" NOT NULL,
    "comment" TEXT,
    "scoredById" TEXT NOT NULL,
    "scoredAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "skill_scores_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "road_tests" (
    "id" TEXT NOT NULL,
    "referenceId" TEXT NOT NULL,
    "traineeProfileId" TEXT NOT NULL,
    "examinerUserId" TEXT NOT NULL,
    "result" "RoadTestResult",
    "minorFaults" INTEGER NOT NULL DEFAULT 0,
    "seriousFaults" INTEGER NOT NULL DEFAULT 0,
    "notes" TEXT,
    "conductedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "road_tests_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "road_test_items" (
    "id" TEXT NOT NULL,
    "roadTestId" TEXT NOT NULL,
    "itemKey" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "result" "RoadTestItemResult" NOT NULL,
    "isCritical" BOOLEAN NOT NULL DEFAULT false,
    "note" TEXT,
    "photoUrl" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "road_test_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "training_packages" (
    "id" TEXT NOT NULL,
    "referenceId" TEXT NOT NULL,
    "branchId" TEXT,
    "name" TEXT NOT NULL,
    "licenseClass" "LicenseClass" NOT NULL,
    "packageType" "PackageType" NOT NULL DEFAULT 'FULL',
    "theoryLessonCount" INTEGER NOT NULL DEFAULT 0,
    "practicalLessonCount" INTEGER NOT NULL DEFAULT 0,
    "basePrice" DECIMAL(20,4) NOT NULL,
    "currencyCode" TEXT NOT NULL DEFAULT 'ETB',
    "description" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "training_packages_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "enrollments" (
    "id" TEXT NOT NULL,
    "referenceId" TEXT NOT NULL,
    "traineeProfileId" TEXT NOT NULL,
    "packageId" TEXT NOT NULL,
    "licenseClass" "LicenseClass" NOT NULL,
    "status" "EnrollmentStatus" NOT NULL DEFAULT 'PENDING',
    "documentsStatus" "DocumentVerificationStatus" NOT NULL DEFAULT 'PENDING',
    "activatedAt" TIMESTAMP(3),
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "enrollments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "enrollment_documents" (
    "id" TEXT NOT NULL,
    "referenceId" TEXT NOT NULL,
    "enrollmentId" TEXT NOT NULL,
    "documentType" "EnrollmentDocumentType" NOT NULL,
    "documentId" TEXT,
    "fileUrl" TEXT,
    "status" "DocumentVerificationStatus" NOT NULL DEFAULT 'PENDING',
    "rejectReason" TEXT,
    "reviewedById" TEXT,
    "reviewedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "enrollment_documents_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "installment_plans" (
    "id" TEXT NOT NULL,
    "referenceId" TEXT NOT NULL,
    "enrollmentId" TEXT NOT NULL,
    "status" "InstallmentPlanStatus" NOT NULL DEFAULT 'ACTIVE',
    "scheduleJson" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "installment_plans_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "installment_dues" (
    "id" TEXT NOT NULL,
    "installmentPlanId" TEXT NOT NULL,
    "sequence" INTEGER NOT NULL,
    "dueDate" TIMESTAMP(3) NOT NULL,
    "amount" DECIMAL(20,4) NOT NULL,
    "status" "InstallmentDueStatus" NOT NULL DEFAULT 'UPCOMING',
    "paidAt" TIMESTAMP(3),
    "invoiceId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "installment_dues_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "waitlist_entries" (
    "id" TEXT NOT NULL,
    "referenceId" TEXT NOT NULL,
    "slotId" TEXT NOT NULL,
    "enrollmentId" TEXT,
    "traineeUserId" TEXT NOT NULL,
    "status" "WaitlistOfferStatus" NOT NULL DEFAULT 'WAITING',
    "offeredAt" TIMESTAMP(3),
    "expiresAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "waitlist_entries_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "promo_codes" (
    "id" TEXT NOT NULL,
    "referenceId" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "discountType" "PromoDiscountType" NOT NULL,
    "discountValue" DECIMAL(20,4) NOT NULL,
    "maxUses" INTEGER,
    "usedCount" INTEGER NOT NULL DEFAULT 0,
    "validFrom" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "validUntil" TIMESTAMP(3),
    "eligibleClasses" "LicenseClass"[],
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "promo_codes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "promo_redemptions" (
    "id" TEXT NOT NULL,
    "promoCodeId" TEXT NOT NULL,
    "enrollmentId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "redeemedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "promo_redemptions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "support_tickets" (
    "id" TEXT NOT NULL,
    "referenceId" TEXT NOT NULL,
    "branchId" TEXT,
    "requesterId" TEXT NOT NULL,
    "assigneeId" TEXT,
    "category" "SupportTicketCategory" NOT NULL DEFAULT 'GENERAL',
    "status" "SupportTicketStatus" NOT NULL DEFAULT 'OPEN',
    "subject" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "slaDueAt" TIMESTAMP(3),
    "resolvedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "support_tickets_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "feedback_ratings" (
    "id" TEXT NOT NULL,
    "referenceId" TEXT NOT NULL,
    "traineeProfileId" TEXT NOT NULL,
    "trainerUserId" TEXT,
    "courseId" TEXT,
    "sessionId" TEXT,
    "rating" INTEGER NOT NULL,
    "comment" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "feedback_ratings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "vehicles" (
    "id" TEXT NOT NULL,
    "referenceId" TEXT NOT NULL,
    "branchId" TEXT,
    "plateNo" TEXT NOT NULL,
    "vin" TEXT,
    "make" TEXT,
    "model" TEXT,
    "year" INTEGER,
    "color" TEXT,
    "licenseClass" "LicenseClass" NOT NULL,
    "transmission" "TransmissionType" NOT NULL DEFAULT 'MANUAL',
    "dualControl" BOOLEAN NOT NULL DEFAULT true,
    "baselineKmL" DECIMAL(10,4) NOT NULL,
    "tankCapacityL" DECIMAL(10,2),
    "fuelType" "FuelType" NOT NULL DEFAULT 'PETROL',
    "serviceIntervalDays" INTEGER NOT NULL DEFAULT 180,
    "serviceIntervalKm" INTEGER,
    "currentOdometer" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "lastRefuelOdo" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "lastServiceDate" TIMESTAMP(3),
    "lastServiceOdo" DECIMAL(12,2),
    "nextServiceDueDate" TIMESTAMP(3),
    "nextServiceDueOdo" DECIMAL(12,2),
    "status" "VehicleStatus" NOT NULL DEFAULT 'ACTIVE',
    "statusSubstate" "VehicleSubstatus" NOT NULL DEFAULT 'AVAILABLE',
    "insuranceExpiry" TIMESTAMP(3),
    "registrationExpiry" TIMESTAMP(3),
    "roadworthyExpiry" TIMESTAMP(3),
    "retiredAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "vehicles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "vehicle_status_history" (
    "id" TEXT NOT NULL,
    "vehicleId" TEXT NOT NULL,
    "fromStatus" "VehicleStatus",
    "toStatus" "VehicleStatus" NOT NULL,
    "fromSubstate" "VehicleSubstatus",
    "toSubstate" "VehicleSubstatus",
    "reason" TEXT,
    "actorUserId" TEXT,
    "isSystem" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "vehicle_status_history_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "vehicle_documents" (
    "id" TEXT NOT NULL,
    "referenceId" TEXT NOT NULL,
    "vehicleId" TEXT NOT NULL,
    "type" "VehicleDocumentType" NOT NULL,
    "number" TEXT,
    "expiry" TIMESTAMP(3),
    "fileUrl" TEXT,
    "documentId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "vehicle_documents_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "odometer_status_logs" (
    "id" TEXT NOT NULL,
    "referenceId" TEXT NOT NULL,
    "vehicleId" TEXT NOT NULL,
    "trainerUserId" TEXT NOT NULL,
    "sessionId" TEXT,
    "odometerValue" DECIMAL(12,2) NOT NULL,
    "photoUrl" TEXT,
    "ocrValue" DECIMAL(12,2),
    "gpsDistanceKm" DECIMAL(12,2),
    "vehicleHealthNotes" "VehicleHealthNote",
    "reviewStatus" "OdometerReviewStatus" NOT NULL DEFAULT 'ACCEPTED',
    "reviewedById" TEXT,
    "supersedesLogId" TEXT,
    "loggedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "odometer_status_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "trainer_vehicle_status_logs" (
    "id" TEXT NOT NULL,
    "referenceId" TEXT NOT NULL,
    "vehicleId" TEXT NOT NULL,
    "trainerProfileId" TEXT NOT NULL,
    "condition" "VehicleHealthNote" NOT NULL,
    "notes" TEXT,
    "loggedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "trainer_vehicle_status_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "fuel_price_tariffs" (
    "id" TEXT NOT NULL,
    "referenceId" TEXT NOT NULL,
    "fuelType" "FuelType" NOT NULL,
    "pricePerLiter" DECIMAL(12,4) NOT NULL,
    "currencyCode" TEXT NOT NULL DEFAULT 'ETB',
    "effectiveFrom" TIMESTAMP(3) NOT NULL,
    "effectiveUntil" TIMESTAMP(3),
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "fuel_price_tariffs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "fuel_requests" (
    "id" TEXT NOT NULL,
    "referenceId" TEXT NOT NULL,
    "vehicleId" TEXT NOT NULL,
    "trainerUserId" TEXT NOT NULL,
    "startOdo" DECIMAL(12,2) NOT NULL,
    "endOdo" DECIMAL(12,2) NOT NULL,
    "distanceKm" DECIMAL(12,2) NOT NULL,
    "calculatedLiters" DECIMAL(12,3) NOT NULL,
    "requestedLiters" DECIMAL(12,3) NOT NULL,
    "fuelUnitPrice" DECIMAL(12,4),
    "totalCost" DECIMAL(20,4),
    "variancePct" DECIMAL(8,2),
    "flagReasons" TEXT[],
    "justification" TEXT,
    "status" "FuelRequestStatus" NOT NULL DEFAULT 'DRAFT',
    "approvedById" TEXT,
    "approvedAt" TIMESTAMP(3),
    "receiptUrl" TEXT,
    "gaugePhotoUrl" TEXT,
    "receiptLiters" DECIMAL(12,3),
    "receiptAmount" DECIMAL(20,4),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "fuel_requests_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "courses" (
    "id" TEXT NOT NULL,
    "referenceId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "licenseClass" "LicenseClass" NOT NULL,
    "language" TEXT NOT NULL DEFAULT 'en',
    "version" INTEGER NOT NULL DEFAULT 1,
    "status" "ContentPublishStatus" NOT NULL DEFAULT 'DRAFT',
    "description" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "courses_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "modules" (
    "id" TEXT NOT NULL,
    "referenceId" TEXT NOT NULL,
    "courseId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "status" "ContentPublishStatus" NOT NULL DEFAULT 'DRAFT',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "modules_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "lessons" (
    "id" TEXT NOT NULL,
    "referenceId" TEXT NOT NULL,
    "moduleId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "contentType" TEXT,
    "contentUrl" TEXT,
    "body" TEXT,
    "language" TEXT NOT NULL DEFAULT 'en',
    "version" INTEGER NOT NULL DEFAULT 1,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "status" "ContentPublishStatus" NOT NULL DEFAULT 'DRAFT',
    "durationMin" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "lessons_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "lesson_progress" (
    "id" TEXT NOT NULL,
    "lessonId" TEXT NOT NULL,
    "traineeProfileId" TEXT NOT NULL,
    "completed" BOOLEAN NOT NULL DEFAULT false,
    "progressPct" INTEGER NOT NULL DEFAULT 0,
    "lastAccessedAt" TIMESTAMP(3),
    "completedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "lesson_progress_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "resource_library_items" (
    "id" TEXT NOT NULL,
    "referenceId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "topic" TEXT,
    "licenseClass" "LicenseClass",
    "language" TEXT NOT NULL DEFAULT 'en',
    "fileUrl" TEXT,
    "documentId" TEXT,
    "effectiveDate" TIMESTAMP(3),
    "status" "ContentPublishStatus" NOT NULL DEFAULT 'PUBLISHED',
    "supersededById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "resource_library_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "question_bank" (
    "id" TEXT NOT NULL,
    "referenceId" TEXT NOT NULL,
    "topic" TEXT NOT NULL,
    "difficulty" "QuestionDifficulty" NOT NULL DEFAULT 'MEDIUM',
    "licenseClass" "LicenseClass",
    "language" TEXT NOT NULL DEFAULT 'en',
    "prompt" TEXT NOT NULL,
    "explanation" TEXT,
    "imageUrl" TEXT,
    "choicesJson" JSONB NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "question_bank_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "exams" (
    "id" TEXT NOT NULL,
    "referenceId" TEXT NOT NULL,
    "courseId" TEXT,
    "title" TEXT NOT NULL,
    "licenseClass" "LicenseClass",
    "language" TEXT NOT NULL DEFAULT 'en',
    "passThreshold" INTEGER NOT NULL DEFAULT 70,
    "durationMin" INTEGER,
    "questionCount" INTEGER,
    "status" "ContentPublishStatus" NOT NULL DEFAULT 'DRAFT',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "exams_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "exam_attempts" (
    "id" TEXT NOT NULL,
    "referenceId" TEXT NOT NULL,
    "examId" TEXT NOT NULL,
    "traineeProfileId" TEXT NOT NULL,
    "status" "ExamAttemptStatus" NOT NULL DEFAULT 'IN_PROGRESS',
    "score" DECIMAL(5,2),
    "topicBreakdown" JSONB,
    "focusLossCount" INTEGER NOT NULL DEFAULT 0,
    "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "submittedAt" TIMESTAMP(3),
    "answersJson" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "exam_attempts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "work_orders" (
    "id" TEXT NOT NULL,
    "referenceId" TEXT NOT NULL,
    "vehicleId" TEXT NOT NULL,
    "type" "MaintenanceType" NOT NULL,
    "status" "WorkOrderStatus" NOT NULL DEFAULT 'OPENED',
    "estimate" DECIMAL(20,4),
    "actualCost" DECIMAL(20,4),
    "mechanicId" TEXT,
    "description" TEXT,
    "openedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completedAt" TIMESTAMP(3),
    "clearedAt" TIMESTAMP(3),
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "work_orders_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "maintenance_records" (
    "id" TEXT NOT NULL,
    "referenceId" TEXT NOT NULL,
    "vehicleId" TEXT NOT NULL,
    "workOrderId" TEXT,
    "type" "MaintenanceType" NOT NULL DEFAULT 'SCHEDULED',
    "serviceDate" TIMESTAMP(3) NOT NULL,
    "nextDueDate" TIMESTAMP(3),
    "nextDueOdo" DECIMAL(12,2),
    "odometerAtService" DECIMAL(12,2),
    "serviceNotes" TEXT,
    "cost" DECIMAL(20,4),
    "partsJson" JSONB,
    "laborHours" DECIMAL(8,2),
    "warrantyUntil" TIMESTAMP(3),
    "clearedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "maintenance_records_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "parts_inventory" (
    "id" TEXT NOT NULL,
    "referenceId" TEXT NOT NULL,
    "sku" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "quantity" INTEGER NOT NULL DEFAULT 0,
    "reorderLevel" INTEGER NOT NULL DEFAULT 0,
    "unitCost" DECIMAL(20,4),
    "supplier" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "parts_inventory_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "work_order_part_usages" (
    "id" TEXT NOT NULL,
    "workOrderId" TEXT NOT NULL,
    "partsInventoryId" TEXT NOT NULL,
    "quantity" INTEGER NOT NULL,
    "unitCost" DECIMAL(20,4),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "work_order_part_usages_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tyre_registry" (
    "id" TEXT NOT NULL,
    "referenceId" TEXT NOT NULL,
    "vehicleId" TEXT NOT NULL,
    "serial" TEXT NOT NULL,
    "position" TEXT NOT NULL,
    "installedKm" DECIMAL(12,2),
    "currentKm" DECIMAL(12,2),
    "installedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "removedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "tyre_registry_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "branches" (
    "id" TEXT NOT NULL,
    "referenceId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "address" TEXT,
    "phone" TEXT,
    "email" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "branches_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "yards" (
    "id" TEXT NOT NULL,
    "referenceId" TEXT NOT NULL,
    "branchId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "address" TEXT,
    "capacity" INTEGER,
    "latitude" DECIMAL(10,7),
    "longitude" DECIMAL(10,7),
    "geofenceRadiusM" INTEGER NOT NULL DEFAULT 150,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "yards_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "branch_memberships" (
    "id" TEXT NOT NULL,
    "branchId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "role" "DsimsOperationalRole" NOT NULL,
    "isPrimary" BOOLEAN NOT NULL DEFAULT false,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "branch_memberships_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "trainee_profiles" (
    "id" TEXT NOT NULL,
    "referenceId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "dateOfBirth" TIMESTAMP(3),
    "nationalId" TEXT,
    "passportNumber" TEXT,
    "preferredLanguage" TEXT NOT NULL DEFAULT 'en',
    "photoUrl" TEXT,
    "emergencyContactName" TEXT,
    "emergencyContactPhone" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "trainee_profiles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "trainer_profiles" (
    "id" TEXT NOT NULL,
    "referenceId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "licenseClass" "LicenseClass",
    "instructorPermitNo" TEXT,
    "permitExpiresAt" TIMESTAMP(3),
    "isSafetyFlagged" BOOLEAN NOT NULL DEFAULT false,
    "accidentCount" INTEGER NOT NULL DEFAULT 0,
    "safetyFlagReason" TEXT,
    "flaggedAt" TIMESTAMP(3),
    "preferredLanguage" TEXT NOT NULL DEFAULT 'en',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "trainer_profiles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "employee_profiles" (
    "id" TEXT NOT NULL,
    "referenceId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "branchId" TEXT,
    "employeeNumber" TEXT,
    "jobTitle" TEXT,
    "employmentType" TEXT,
    "hireDate" TIMESTAMP(3),
    "photoUrl" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "employee_profiles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "guardian_links" (
    "id" TEXT NOT NULL,
    "guardianUserId" TEXT NOT NULL,
    "traineeUserId" TEXT NOT NULL,
    "relationship" TEXT,
    "consentAccepted" BOOLEAN NOT NULL DEFAULT false,
    "consentAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "guardian_links_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "accident_reports" (
    "id" TEXT NOT NULL,
    "referenceId" TEXT NOT NULL,
    "vehicleId" TEXT NOT NULL,
    "trainerUserId" TEXT NOT NULL,
    "traineeUserId" TEXT,
    "sessionId" TEXT,
    "gpsLat" DECIMAL(10,7) NOT NULL,
    "gpsLng" DECIMAL(10,7) NOT NULL,
    "severity" "AccidentSeverity" NOT NULL,
    "status" "AccidentReportStatus" NOT NULL DEFAULT 'SUBMITTED',
    "faultParty" "FaultParty",
    "description" TEXT NOT NULL,
    "injury" BOOLEAN NOT NULL DEFAULT false,
    "policeRef" TEXT,
    "insuranceClaimRef" TEXT,
    "countsTowardFlag" BOOLEAN NOT NULL DEFAULT false,
    "confirmedById" TEXT,
    "confirmedAt" TIMESTAMP(3),
    "occurredAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "accident_reports_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "accident_photos" (
    "id" TEXT NOT NULL,
    "accidentReportId" TEXT NOT NULL,
    "fileUrl" TEXT NOT NULL,
    "contentHash" TEXT,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "accident_photos_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "near_miss_reports" (
    "id" TEXT NOT NULL,
    "referenceId" TEXT NOT NULL,
    "trainerProfileId" TEXT NOT NULL,
    "latitude" DECIMAL(10,7),
    "longitude" DECIMAL(10,7),
    "description" TEXT NOT NULL,
    "occurredAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "near_miss_reports_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "safety_reviews" (
    "id" TEXT NOT NULL,
    "referenceId" TEXT NOT NULL,
    "trainerProfileId" TEXT NOT NULL,
    "outcome" "SafetyReviewOutcome" NOT NULL,
    "conditions" TEXT,
    "reviewerUserId" TEXT NOT NULL,
    "decidedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "safety_reviews_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "safety_appeals" (
    "id" TEXT NOT NULL,
    "referenceId" TEXT NOT NULL,
    "safetyReviewId" TEXT NOT NULL,
    "appealText" TEXT NOT NULL,
    "secondReviewerId" TEXT,
    "decidedAt" TIMESTAMP(3),
    "outcome" "SafetyReviewOutcome",
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "safety_appeals_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "pricing_rules" (
    "id" TEXT NOT NULL,
    "referenceId" TEXT NOT NULL,
    "branchId" TEXT,
    "version" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "formulaJson" JSONB NOT NULL,
    "effectiveFrom" TIMESTAMP(3) NOT NULL,
    "effectiveUntil" TIMESTAMP(3),
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "pricing_rules_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "slots" (
    "id" TEXT NOT NULL,
    "referenceId" TEXT NOT NULL,
    "branchId" TEXT NOT NULL,
    "yardId" TEXT,
    "pricingRuleId" TEXT,
    "licenseClass" "LicenseClass" NOT NULL,
    "startAt" TIMESTAMP(3) NOT NULL,
    "endAt" TIMESTAMP(3) NOT NULL,
    "capacity" INTEGER NOT NULL DEFAULT 1,
    "baseRate" DECIMAL(20,4) NOT NULL,
    "timeFactor" DECIMAL(10,4) NOT NULL DEFAULT 1,
    "dayFactor" DECIMAL(10,4) NOT NULL DEFAULT 1,
    "bookedCount" INTEGER NOT NULL DEFAULT 0,
    "isOpen" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "slots_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "bookings" (
    "id" TEXT NOT NULL,
    "referenceId" TEXT NOT NULL,
    "enrollmentId" TEXT NOT NULL,
    "slotId" TEXT NOT NULL,
    "traineeUserId" TEXT NOT NULL,
    "lockedPrice" DECIMAL(20,4) NOT NULL,
    "status" "BookingStatus" NOT NULL DEFAULT 'CONFIRMED',
    "sessionId" TEXT,
    "cancelledAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "bookings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "training_sessions" (
    "id" TEXT NOT NULL,
    "referenceId" TEXT NOT NULL,
    "trainerUserId" TEXT NOT NULL,
    "traineeUserId" TEXT NOT NULL,
    "vehicleId" TEXT NOT NULL,
    "yardId" TEXT NOT NULL,
    "startAt" TIMESTAMP(3) NOT NULL,
    "endAt" TIMESTAMP(3) NOT NULL,
    "status" "SessionStatus" NOT NULL DEFAULT 'SCHEDULED',
    "overrideReason" TEXT,
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "training_sessions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "session_override_logs" (
    "id" TEXT NOT NULL,
    "sessionId" TEXT NOT NULL,
    "actorUserId" TEXT NOT NULL,
    "reason" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "session_override_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "session_substitutions" (
    "id" TEXT NOT NULL,
    "referenceId" TEXT NOT NULL,
    "originalSessionId" TEXT NOT NULL,
    "replacementSessionId" TEXT,
    "originalVehicleId" TEXT NOT NULL,
    "replacementVehicleId" TEXT,
    "reason" TEXT,
    "performedById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "session_substitutions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "trainer_availability" (
    "id" TEXT NOT NULL,
    "trainerProfileId" TEXT NOT NULL,
    "dayOfWeek" INTEGER NOT NULL,
    "startTime" TEXT NOT NULL,
    "endTime" TEXT NOT NULL,
    "isAvailable" BOOLEAN NOT NULL DEFAULT true,
    "effectiveFrom" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "effectiveUntil" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "trainer_availability_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "trip_logs" (
    "id" TEXT NOT NULL,
    "referenceId" TEXT NOT NULL,
    "vehicleId" TEXT NOT NULL,
    "sessionId" TEXT,
    "routeJson" JSONB,
    "distanceKm" DECIMAL(12,2),
    "durationMin" INTEGER,
    "idleMin" INTEGER,
    "startedAt" TIMESTAMP(3) NOT NULL,
    "endedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "trip_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "geofences" (
    "id" TEXT NOT NULL,
    "referenceId" TEXT NOT NULL,
    "branchId" TEXT,
    "yardId" TEXT,
    "name" TEXT NOT NULL,
    "polygonJson" JSONB NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "geofences_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "geofence_breaches" (
    "id" TEXT NOT NULL,
    "geofenceId" TEXT NOT NULL,
    "vehicleId" TEXT,
    "sessionId" TEXT,
    "latitude" DECIMAL(10,7),
    "longitude" DECIMAL(10,7),
    "breachedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "geofence_breaches_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "asset_driver_assignments_referenceId_key" ON "asset_driver_assignments"("referenceId");

-- CreateIndex
CREATE INDEX "asset_driver_assignments_vehicleId_custodyStatus_idx" ON "asset_driver_assignments"("vehicleId", "custodyStatus");

-- CreateIndex
CREATE INDEX "asset_driver_assignments_trainerProfileId_custodyStatus_idx" ON "asset_driver_assignments"("trainerProfileId", "custodyStatus");

-- CreateIndex
CREATE UNIQUE INDEX "fixed_assets_referenceId_key" ON "fixed_assets"("referenceId");

-- CreateIndex
CREATE INDEX "fixed_assets_category_isActive_idx" ON "fixed_assets"("category", "isActive");

-- CreateIndex
CREATE UNIQUE INDEX "employment_contracts_referenceId_key" ON "employment_contracts"("referenceId");

-- CreateIndex
CREATE INDEX "employment_contracts_employeeProfileId_startDate_idx" ON "employment_contracts"("employeeProfileId", "startDate");

-- CreateIndex
CREATE UNIQUE INDEX "leave_requests_referenceId_key" ON "leave_requests"("referenceId");

-- CreateIndex
CREATE INDEX "leave_requests_employeeProfileId_status_idx" ON "leave_requests"("employeeProfileId", "status");

-- CreateIndex
CREATE INDEX "leave_requests_startDate_endDate_idx" ON "leave_requests"("startDate", "endDate");

-- CreateIndex
CREATE UNIQUE INDEX "staff_credentials_referenceId_key" ON "staff_credentials"("referenceId");

-- CreateIndex
CREATE INDEX "staff_credentials_employeeProfileId_expiresAt_idx" ON "staff_credentials"("employeeProfileId", "expiresAt");

-- CreateIndex
CREATE INDEX "staff_attendance_logs_employeeProfileId_clockInAt_idx" ON "staff_attendance_logs"("employeeProfileId", "clockInAt");

-- CreateIndex
CREATE UNIQUE INDEX "payroll_runs_referenceId_key" ON "payroll_runs"("referenceId");

-- CreateIndex
CREATE INDEX "payroll_runs_month_status_idx" ON "payroll_runs"("month", "status");

-- CreateIndex
CREATE UNIQUE INDEX "payslips_referenceId_key" ON "payslips"("referenceId");

-- CreateIndex
CREATE UNIQUE INDEX "payslips_payrollRunId_employeeProfileId_key" ON "payslips"("payrollRunId", "employeeProfileId");

-- CreateIndex
CREATE UNIQUE INDEX "qr_attendance_logs_referenceId_key" ON "qr_attendance_logs"("referenceId");

-- CreateIndex
CREATE INDEX "qr_attendance_logs_sessionId_scannedAt_idx" ON "qr_attendance_logs"("sessionId", "scannedAt");

-- CreateIndex
CREATE INDEX "qr_attendance_logs_traineeUserId_scannedAt_idx" ON "qr_attendance_logs"("traineeUserId", "scannedAt");

-- CreateIndex
CREATE UNIQUE INDEX "pre_trip_inspections_referenceId_key" ON "pre_trip_inspections"("referenceId");

-- CreateIndex
CREATE INDEX "pre_trip_inspections_sessionId_idx" ON "pre_trip_inspections"("sessionId");

-- CreateIndex
CREATE INDEX "pre_trip_inspections_vehicleId_inspectedAt_idx" ON "pre_trip_inspections"("vehicleId", "inspectedAt");

-- CreateIndex
CREATE UNIQUE INDEX "post_trip_inspections_referenceId_key" ON "post_trip_inspections"("referenceId");

-- CreateIndex
CREATE INDEX "post_trip_inspections_sessionId_idx" ON "post_trip_inspections"("sessionId");

-- CreateIndex
CREATE INDEX "post_trip_inspections_vehicleId_inspectedAt_idx" ON "post_trip_inspections"("vehicleId", "inspectedAt");

-- CreateIndex
CREATE INDEX "inspection_items_preTripInspectionId_idx" ON "inspection_items"("preTripInspectionId");

-- CreateIndex
CREATE INDEX "inspection_items_postTripInspectionId_idx" ON "inspection_items"("postTripInspectionId");

-- CreateIndex
CREATE UNIQUE INDEX "certificates_referenceId_key" ON "certificates"("referenceId");

-- CreateIndex
CREATE UNIQUE INDEX "certificates_number_key" ON "certificates"("number");

-- CreateIndex
CREATE INDEX "certificates_traineeProfileId_idx" ON "certificates"("traineeProfileId");

-- CreateIndex
CREATE INDEX "certificates_status_issuedAt_idx" ON "certificates"("status", "issuedAt");

-- CreateIndex
CREATE INDEX "certificate_verification_logs_certificateId_verifiedAt_idx" ON "certificate_verification_logs"("certificateId", "verifiedAt");

-- CreateIndex
CREATE UNIQUE INDEX "skills_referenceId_key" ON "skills"("referenceId");

-- CreateIndex
CREATE INDEX "skills_licenseClass_isActive_idx" ON "skills"("licenseClass", "isActive");

-- CreateIndex
CREATE UNIQUE INDEX "skills_licenseClass_skillGroup_name_key" ON "skills"("licenseClass", "skillGroup", "name");

-- CreateIndex
CREATE UNIQUE INDEX "skill_scores_referenceId_key" ON "skill_scores"("referenceId");

-- CreateIndex
CREATE INDEX "skill_scores_traineeProfileId_skillId_scoredAt_idx" ON "skill_scores"("traineeProfileId", "skillId", "scoredAt");

-- CreateIndex
CREATE INDEX "skill_scores_sessionId_idx" ON "skill_scores"("sessionId");

-- CreateIndex
CREATE UNIQUE INDEX "road_tests_referenceId_key" ON "road_tests"("referenceId");

-- CreateIndex
CREATE INDEX "road_tests_traineeProfileId_conductedAt_idx" ON "road_tests"("traineeProfileId", "conductedAt");

-- CreateIndex
CREATE INDEX "road_test_items_roadTestId_idx" ON "road_test_items"("roadTestId");

-- CreateIndex
CREATE UNIQUE INDEX "training_packages_referenceId_key" ON "training_packages"("referenceId");

-- CreateIndex
CREATE INDEX "training_packages_licenseClass_isActive_idx" ON "training_packages"("licenseClass", "isActive");

-- CreateIndex
CREATE INDEX "training_packages_branchId_idx" ON "training_packages"("branchId");

-- CreateIndex
CREATE UNIQUE INDEX "enrollments_referenceId_key" ON "enrollments"("referenceId");

-- CreateIndex
CREATE INDEX "enrollments_traineeProfileId_status_idx" ON "enrollments"("traineeProfileId", "status");

-- CreateIndex
CREATE INDEX "enrollments_packageId_idx" ON "enrollments"("packageId");

-- CreateIndex
CREATE INDEX "enrollments_status_idx" ON "enrollments"("status");

-- CreateIndex
CREATE UNIQUE INDEX "enrollment_documents_referenceId_key" ON "enrollment_documents"("referenceId");

-- CreateIndex
CREATE INDEX "enrollment_documents_enrollmentId_status_idx" ON "enrollment_documents"("enrollmentId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "installment_plans_referenceId_key" ON "installment_plans"("referenceId");

-- CreateIndex
CREATE INDEX "installment_plans_enrollmentId_status_idx" ON "installment_plans"("enrollmentId", "status");

-- CreateIndex
CREATE INDEX "installment_dues_dueDate_status_idx" ON "installment_dues"("dueDate", "status");

-- CreateIndex
CREATE UNIQUE INDEX "installment_dues_installmentPlanId_sequence_key" ON "installment_dues"("installmentPlanId", "sequence");

-- CreateIndex
CREATE UNIQUE INDEX "waitlist_entries_referenceId_key" ON "waitlist_entries"("referenceId");

-- CreateIndex
CREATE INDEX "waitlist_entries_slotId_status_idx" ON "waitlist_entries"("slotId", "status");

-- CreateIndex
CREATE INDEX "waitlist_entries_traineeUserId_idx" ON "waitlist_entries"("traineeUserId");

-- CreateIndex
CREATE UNIQUE INDEX "promo_codes_referenceId_key" ON "promo_codes"("referenceId");

-- CreateIndex
CREATE UNIQUE INDEX "promo_codes_code_key" ON "promo_codes"("code");

-- CreateIndex
CREATE INDEX "promo_codes_isActive_validFrom_validUntil_idx" ON "promo_codes"("isActive", "validFrom", "validUntil");

-- CreateIndex
CREATE INDEX "promo_redemptions_userId_idx" ON "promo_redemptions"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "promo_redemptions_promoCodeId_enrollmentId_key" ON "promo_redemptions"("promoCodeId", "enrollmentId");

-- CreateIndex
CREATE UNIQUE INDEX "support_tickets_referenceId_key" ON "support_tickets"("referenceId");

-- CreateIndex
CREATE INDEX "support_tickets_status_slaDueAt_idx" ON "support_tickets"("status", "slaDueAt");

-- CreateIndex
CREATE INDEX "support_tickets_requesterId_idx" ON "support_tickets"("requesterId");

-- CreateIndex
CREATE UNIQUE INDEX "feedback_ratings_referenceId_key" ON "feedback_ratings"("referenceId");

-- CreateIndex
CREATE INDEX "feedback_ratings_traineeProfileId_idx" ON "feedback_ratings"("traineeProfileId");

-- CreateIndex
CREATE INDEX "feedback_ratings_trainerUserId_idx" ON "feedback_ratings"("trainerUserId");

-- CreateIndex
CREATE UNIQUE INDEX "vehicles_referenceId_key" ON "vehicles"("referenceId");

-- CreateIndex
CREATE UNIQUE INDEX "vehicles_plateNo_key" ON "vehicles"("plateNo");

-- CreateIndex
CREATE UNIQUE INDEX "vehicles_vin_key" ON "vehicles"("vin");

-- CreateIndex
CREATE INDEX "vehicles_branchId_status_idx" ON "vehicles"("branchId", "status");

-- CreateIndex
CREATE INDEX "vehicles_status_statusSubstate_idx" ON "vehicles"("status", "statusSubstate");

-- CreateIndex
CREATE INDEX "vehicles_nextServiceDueDate_idx" ON "vehicles"("nextServiceDueDate");

-- CreateIndex
CREATE INDEX "vehicle_status_history_vehicleId_createdAt_idx" ON "vehicle_status_history"("vehicleId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "vehicle_documents_referenceId_key" ON "vehicle_documents"("referenceId");

-- CreateIndex
CREATE INDEX "vehicle_documents_vehicleId_type_idx" ON "vehicle_documents"("vehicleId", "type");

-- CreateIndex
CREATE INDEX "vehicle_documents_expiry_idx" ON "vehicle_documents"("expiry");

-- CreateIndex
CREATE UNIQUE INDEX "odometer_status_logs_referenceId_key" ON "odometer_status_logs"("referenceId");

-- CreateIndex
CREATE INDEX "odometer_status_logs_vehicleId_loggedAt_idx" ON "odometer_status_logs"("vehicleId", "loggedAt");

-- CreateIndex
CREATE INDEX "odometer_status_logs_sessionId_idx" ON "odometer_status_logs"("sessionId");

-- CreateIndex
CREATE INDEX "odometer_status_logs_reviewStatus_idx" ON "odometer_status_logs"("reviewStatus");

-- CreateIndex
CREATE UNIQUE INDEX "trainer_vehicle_status_logs_referenceId_key" ON "trainer_vehicle_status_logs"("referenceId");

-- CreateIndex
CREATE INDEX "trainer_vehicle_status_logs_vehicleId_loggedAt_idx" ON "trainer_vehicle_status_logs"("vehicleId", "loggedAt");

-- CreateIndex
CREATE UNIQUE INDEX "fuel_price_tariffs_referenceId_key" ON "fuel_price_tariffs"("referenceId");

-- CreateIndex
CREATE INDEX "fuel_price_tariffs_fuelType_effectiveFrom_idx" ON "fuel_price_tariffs"("fuelType", "effectiveFrom");

-- CreateIndex
CREATE UNIQUE INDEX "fuel_requests_referenceId_key" ON "fuel_requests"("referenceId");

-- CreateIndex
CREATE INDEX "fuel_requests_vehicleId_status_idx" ON "fuel_requests"("vehicleId", "status");

-- CreateIndex
CREATE INDEX "fuel_requests_trainerUserId_createdAt_idx" ON "fuel_requests"("trainerUserId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "courses_referenceId_key" ON "courses"("referenceId");

-- CreateIndex
CREATE INDEX "courses_licenseClass_status_idx" ON "courses"("licenseClass", "status");

-- CreateIndex
CREATE UNIQUE INDEX "modules_referenceId_key" ON "modules"("referenceId");

-- CreateIndex
CREATE INDEX "modules_courseId_sortOrder_idx" ON "modules"("courseId", "sortOrder");

-- CreateIndex
CREATE UNIQUE INDEX "lessons_referenceId_key" ON "lessons"("referenceId");

-- CreateIndex
CREATE INDEX "lessons_moduleId_sortOrder_idx" ON "lessons"("moduleId", "sortOrder");

-- CreateIndex
CREATE INDEX "lesson_progress_traineeProfileId_idx" ON "lesson_progress"("traineeProfileId");

-- CreateIndex
CREATE UNIQUE INDEX "lesson_progress_lessonId_traineeProfileId_key" ON "lesson_progress"("lessonId", "traineeProfileId");

-- CreateIndex
CREATE UNIQUE INDEX "resource_library_items_referenceId_key" ON "resource_library_items"("referenceId");

-- CreateIndex
CREATE INDEX "resource_library_items_licenseClass_language_status_idx" ON "resource_library_items"("licenseClass", "language", "status");

-- CreateIndex
CREATE UNIQUE INDEX "question_bank_referenceId_key" ON "question_bank"("referenceId");

-- CreateIndex
CREATE INDEX "question_bank_topic_difficulty_licenseClass_idx" ON "question_bank"("topic", "difficulty", "licenseClass");

-- CreateIndex
CREATE UNIQUE INDEX "exams_referenceId_key" ON "exams"("referenceId");

-- CreateIndex
CREATE INDEX "exams_licenseClass_status_idx" ON "exams"("licenseClass", "status");

-- CreateIndex
CREATE UNIQUE INDEX "exam_attempts_referenceId_key" ON "exam_attempts"("referenceId");

-- CreateIndex
CREATE INDEX "exam_attempts_traineeProfileId_examId_idx" ON "exam_attempts"("traineeProfileId", "examId");

-- CreateIndex
CREATE INDEX "exam_attempts_status_startedAt_idx" ON "exam_attempts"("status", "startedAt");

-- CreateIndex
CREATE UNIQUE INDEX "work_orders_referenceId_key" ON "work_orders"("referenceId");

-- CreateIndex
CREATE INDEX "work_orders_vehicleId_status_idx" ON "work_orders"("vehicleId", "status");

-- CreateIndex
CREATE INDEX "work_orders_mechanicId_idx" ON "work_orders"("mechanicId");

-- CreateIndex
CREATE UNIQUE INDEX "maintenance_records_referenceId_key" ON "maintenance_records"("referenceId");

-- CreateIndex
CREATE INDEX "maintenance_records_vehicleId_serviceDate_idx" ON "maintenance_records"("vehicleId", "serviceDate");

-- CreateIndex
CREATE INDEX "maintenance_records_nextDueDate_idx" ON "maintenance_records"("nextDueDate");

-- CreateIndex
CREATE UNIQUE INDEX "parts_inventory_referenceId_key" ON "parts_inventory"("referenceId");

-- CreateIndex
CREATE UNIQUE INDEX "parts_inventory_sku_key" ON "parts_inventory"("sku");

-- CreateIndex
CREATE INDEX "parts_inventory_quantity_reorderLevel_idx" ON "parts_inventory"("quantity", "reorderLevel");

-- CreateIndex
CREATE INDEX "work_order_part_usages_workOrderId_idx" ON "work_order_part_usages"("workOrderId");

-- CreateIndex
CREATE UNIQUE INDEX "tyre_registry_referenceId_key" ON "tyre_registry"("referenceId");

-- CreateIndex
CREATE UNIQUE INDEX "tyre_registry_serial_key" ON "tyre_registry"("serial");

-- CreateIndex
CREATE INDEX "tyre_registry_vehicleId_position_idx" ON "tyre_registry"("vehicleId", "position");

-- CreateIndex
CREATE UNIQUE INDEX "branches_referenceId_key" ON "branches"("referenceId");

-- CreateIndex
CREATE UNIQUE INDEX "branches_code_key" ON "branches"("code");

-- CreateIndex
CREATE INDEX "branches_isActive_idx" ON "branches"("isActive");

-- CreateIndex
CREATE INDEX "branches_deletedAt_idx" ON "branches"("deletedAt");

-- CreateIndex
CREATE UNIQUE INDEX "yards_referenceId_key" ON "yards"("referenceId");

-- CreateIndex
CREATE INDEX "yards_branchId_idx" ON "yards"("branchId");

-- CreateIndex
CREATE INDEX "yards_isActive_idx" ON "yards"("isActive");

-- CreateIndex
CREATE INDEX "branch_memberships_userId_idx" ON "branch_memberships"("userId");

-- CreateIndex
CREATE INDEX "branch_memberships_branchId_role_idx" ON "branch_memberships"("branchId", "role");

-- CreateIndex
CREATE UNIQUE INDEX "branch_memberships_branchId_userId_role_key" ON "branch_memberships"("branchId", "userId", "role");

-- CreateIndex
CREATE UNIQUE INDEX "trainee_profiles_referenceId_key" ON "trainee_profiles"("referenceId");

-- CreateIndex
CREATE UNIQUE INDEX "trainee_profiles_userId_key" ON "trainee_profiles"("userId");

-- CreateIndex
CREATE INDEX "trainee_profiles_nationalId_idx" ON "trainee_profiles"("nationalId");

-- CreateIndex
CREATE INDEX "trainee_profiles_deletedAt_idx" ON "trainee_profiles"("deletedAt");

-- CreateIndex
CREATE UNIQUE INDEX "trainer_profiles_referenceId_key" ON "trainer_profiles"("referenceId");

-- CreateIndex
CREATE UNIQUE INDEX "trainer_profiles_userId_key" ON "trainer_profiles"("userId");

-- CreateIndex
CREATE INDEX "trainer_profiles_isSafetyFlagged_idx" ON "trainer_profiles"("isSafetyFlagged");

-- CreateIndex
CREATE INDEX "trainer_profiles_deletedAt_idx" ON "trainer_profiles"("deletedAt");

-- CreateIndex
CREATE UNIQUE INDEX "employee_profiles_referenceId_key" ON "employee_profiles"("referenceId");

-- CreateIndex
CREATE UNIQUE INDEX "employee_profiles_userId_key" ON "employee_profiles"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "employee_profiles_employeeNumber_key" ON "employee_profiles"("employeeNumber");

-- CreateIndex
CREATE INDEX "employee_profiles_branchId_idx" ON "employee_profiles"("branchId");

-- CreateIndex
CREATE INDEX "employee_profiles_isActive_idx" ON "employee_profiles"("isActive");

-- CreateIndex
CREATE INDEX "guardian_links_traineeUserId_idx" ON "guardian_links"("traineeUserId");

-- CreateIndex
CREATE UNIQUE INDEX "guardian_links_guardianUserId_traineeUserId_key" ON "guardian_links"("guardianUserId", "traineeUserId");

-- CreateIndex
CREATE UNIQUE INDEX "accident_reports_referenceId_key" ON "accident_reports"("referenceId");

-- CreateIndex
CREATE INDEX "accident_reports_vehicleId_occurredAt_idx" ON "accident_reports"("vehicleId", "occurredAt");

-- CreateIndex
CREATE INDEX "accident_reports_trainerUserId_status_idx" ON "accident_reports"("trainerUserId", "status");

-- CreateIndex
CREATE INDEX "accident_reports_status_countsTowardFlag_idx" ON "accident_reports"("status", "countsTowardFlag");

-- CreateIndex
CREATE INDEX "accident_photos_accidentReportId_idx" ON "accident_photos"("accidentReportId");

-- CreateIndex
CREATE UNIQUE INDEX "near_miss_reports_referenceId_key" ON "near_miss_reports"("referenceId");

-- CreateIndex
CREATE INDEX "near_miss_reports_trainerProfileId_occurredAt_idx" ON "near_miss_reports"("trainerProfileId", "occurredAt");

-- CreateIndex
CREATE UNIQUE INDEX "safety_reviews_referenceId_key" ON "safety_reviews"("referenceId");

-- CreateIndex
CREATE INDEX "safety_reviews_trainerProfileId_decidedAt_idx" ON "safety_reviews"("trainerProfileId", "decidedAt");

-- CreateIndex
CREATE UNIQUE INDEX "safety_appeals_referenceId_key" ON "safety_appeals"("referenceId");

-- CreateIndex
CREATE INDEX "safety_appeals_safetyReviewId_idx" ON "safety_appeals"("safetyReviewId");

-- CreateIndex
CREATE UNIQUE INDEX "pricing_rules_referenceId_key" ON "pricing_rules"("referenceId");

-- CreateIndex
CREATE INDEX "pricing_rules_effectiveFrom_isActive_idx" ON "pricing_rules"("effectiveFrom", "isActive");

-- CreateIndex
CREATE UNIQUE INDEX "pricing_rules_branchId_version_key" ON "pricing_rules"("branchId", "version");

-- CreateIndex
CREATE UNIQUE INDEX "slots_referenceId_key" ON "slots"("referenceId");

-- CreateIndex
CREATE INDEX "slots_branchId_startAt_licenseClass_idx" ON "slots"("branchId", "startAt", "licenseClass");

-- CreateIndex
CREATE INDEX "slots_yardId_startAt_idx" ON "slots"("yardId", "startAt");

-- CreateIndex
CREATE UNIQUE INDEX "bookings_referenceId_key" ON "bookings"("referenceId");

-- CreateIndex
CREATE UNIQUE INDEX "bookings_sessionId_key" ON "bookings"("sessionId");

-- CreateIndex
CREATE INDEX "bookings_enrollmentId_status_idx" ON "bookings"("enrollmentId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "bookings_slotId_traineeUserId_key" ON "bookings"("slotId", "traineeUserId");

-- CreateIndex
CREATE UNIQUE INDEX "training_sessions_referenceId_key" ON "training_sessions"("referenceId");

-- CreateIndex
CREATE INDEX "training_sessions_trainerUserId_startAt_idx" ON "training_sessions"("trainerUserId", "startAt");

-- CreateIndex
CREATE INDEX "training_sessions_traineeUserId_startAt_idx" ON "training_sessions"("traineeUserId", "startAt");

-- CreateIndex
CREATE INDEX "training_sessions_vehicleId_startAt_idx" ON "training_sessions"("vehicleId", "startAt");

-- CreateIndex
CREATE INDEX "training_sessions_yardId_startAt_idx" ON "training_sessions"("yardId", "startAt");

-- CreateIndex
CREATE INDEX "training_sessions_status_startAt_idx" ON "training_sessions"("status", "startAt");

-- CreateIndex
CREATE INDEX "session_override_logs_sessionId_idx" ON "session_override_logs"("sessionId");

-- CreateIndex
CREATE UNIQUE INDEX "session_substitutions_referenceId_key" ON "session_substitutions"("referenceId");

-- CreateIndex
CREATE INDEX "session_substitutions_originalSessionId_idx" ON "session_substitutions"("originalSessionId");

-- CreateIndex
CREATE INDEX "trainer_availability_trainerProfileId_dayOfWeek_idx" ON "trainer_availability"("trainerProfileId", "dayOfWeek");

-- CreateIndex
CREATE UNIQUE INDEX "trip_logs_referenceId_key" ON "trip_logs"("referenceId");

-- CreateIndex
CREATE INDEX "trip_logs_vehicleId_startedAt_idx" ON "trip_logs"("vehicleId", "startedAt");

-- CreateIndex
CREATE INDEX "trip_logs_sessionId_idx" ON "trip_logs"("sessionId");

-- CreateIndex
CREATE UNIQUE INDEX "geofences_referenceId_key" ON "geofences"("referenceId");

-- CreateIndex
CREATE INDEX "geofences_branchId_isActive_idx" ON "geofences"("branchId", "isActive");

-- CreateIndex
CREATE INDEX "geofence_breaches_geofenceId_breachedAt_idx" ON "geofence_breaches"("geofenceId", "breachedAt");

-- AddForeignKey
ALTER TABLE "asset_driver_assignments" ADD CONSTRAINT "asset_driver_assignments_vehicleId_fkey" FOREIGN KEY ("vehicleId") REFERENCES "vehicles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "asset_driver_assignments" ADD CONSTRAINT "asset_driver_assignments_trainerProfileId_fkey" FOREIGN KEY ("trainerProfileId") REFERENCES "trainer_profiles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fixed_assets" ADD CONSTRAINT "fixed_assets_assignedToUserId_fkey" FOREIGN KEY ("assignedToUserId") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "employment_contracts" ADD CONSTRAINT "employment_contracts_employeeProfileId_fkey" FOREIGN KEY ("employeeProfileId") REFERENCES "employee_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "leave_requests" ADD CONSTRAINT "leave_requests_employeeProfileId_fkey" FOREIGN KEY ("employeeProfileId") REFERENCES "employee_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "leave_requests" ADD CONSTRAINT "leave_requests_reviewedById_fkey" FOREIGN KEY ("reviewedById") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "staff_credentials" ADD CONSTRAINT "staff_credentials_employeeProfileId_fkey" FOREIGN KEY ("employeeProfileId") REFERENCES "employee_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "staff_attendance_logs" ADD CONSTRAINT "staff_attendance_logs_employeeProfileId_fkey" FOREIGN KEY ("employeeProfileId") REFERENCES "employee_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payroll_runs" ADD CONSTRAINT "payroll_runs_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "branches"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payroll_runs" ADD CONSTRAINT "payroll_runs_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payslips" ADD CONSTRAINT "payslips_payrollRunId_fkey" FOREIGN KEY ("payrollRunId") REFERENCES "payroll_runs"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payslips" ADD CONSTRAINT "payslips_employeeProfileId_fkey" FOREIGN KEY ("employeeProfileId") REFERENCES "employee_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "qr_attendance_logs" ADD CONSTRAINT "qr_attendance_logs_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "training_sessions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "qr_attendance_logs" ADD CONSTRAINT "qr_attendance_logs_traineeUserId_fkey" FOREIGN KEY ("traineeUserId") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "qr_attendance_logs" ADD CONSTRAINT "qr_attendance_logs_trainerUserId_fkey" FOREIGN KEY ("trainerUserId") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pre_trip_inspections" ADD CONSTRAINT "pre_trip_inspections_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "training_sessions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pre_trip_inspections" ADD CONSTRAINT "pre_trip_inspections_vehicleId_fkey" FOREIGN KEY ("vehicleId") REFERENCES "vehicles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pre_trip_inspections" ADD CONSTRAINT "pre_trip_inspections_inspectorId_fkey" FOREIGN KEY ("inspectorId") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "post_trip_inspections" ADD CONSTRAINT "post_trip_inspections_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "training_sessions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "post_trip_inspections" ADD CONSTRAINT "post_trip_inspections_vehicleId_fkey" FOREIGN KEY ("vehicleId") REFERENCES "vehicles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "post_trip_inspections" ADD CONSTRAINT "post_trip_inspections_inspectorId_fkey" FOREIGN KEY ("inspectorId") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inspection_items" ADD CONSTRAINT "inspection_items_preTripInspectionId_fkey" FOREIGN KEY ("preTripInspectionId") REFERENCES "pre_trip_inspections"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inspection_items" ADD CONSTRAINT "inspection_items_postTripInspectionId_fkey" FOREIGN KEY ("postTripInspectionId") REFERENCES "post_trip_inspections"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "certificates" ADD CONSTRAINT "certificates_traineeProfileId_fkey" FOREIGN KEY ("traineeProfileId") REFERENCES "trainee_profiles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "certificates" ADD CONSTRAINT "certificates_courseId_fkey" FOREIGN KEY ("courseId") REFERENCES "courses"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "certificates" ADD CONSTRAINT "certificates_issuedById_fkey" FOREIGN KEY ("issuedById") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "certificate_verification_logs" ADD CONSTRAINT "certificate_verification_logs_certificateId_fkey" FOREIGN KEY ("certificateId") REFERENCES "certificates"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "skill_scores" ADD CONSTRAINT "skill_scores_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "training_sessions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "skill_scores" ADD CONSTRAINT "skill_scores_traineeProfileId_fkey" FOREIGN KEY ("traineeProfileId") REFERENCES "trainee_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "skill_scores" ADD CONSTRAINT "skill_scores_skillId_fkey" FOREIGN KEY ("skillId") REFERENCES "skills"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "skill_scores" ADD CONSTRAINT "skill_scores_scoredById_fkey" FOREIGN KEY ("scoredById") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "road_tests" ADD CONSTRAINT "road_tests_traineeProfileId_fkey" FOREIGN KEY ("traineeProfileId") REFERENCES "trainee_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "road_tests" ADD CONSTRAINT "road_tests_examinerUserId_fkey" FOREIGN KEY ("examinerUserId") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "road_test_items" ADD CONSTRAINT "road_test_items_roadTestId_fkey" FOREIGN KEY ("roadTestId") REFERENCES "road_tests"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "training_packages" ADD CONSTRAINT "training_packages_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "branches"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "enrollments" ADD CONSTRAINT "enrollments_traineeProfileId_fkey" FOREIGN KEY ("traineeProfileId") REFERENCES "trainee_profiles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "enrollments" ADD CONSTRAINT "enrollments_packageId_fkey" FOREIGN KEY ("packageId") REFERENCES "training_packages"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "enrollments" ADD CONSTRAINT "enrollments_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "enrollment_documents" ADD CONSTRAINT "enrollment_documents_enrollmentId_fkey" FOREIGN KEY ("enrollmentId") REFERENCES "enrollments"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "enrollment_documents" ADD CONSTRAINT "enrollment_documents_reviewedById_fkey" FOREIGN KEY ("reviewedById") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "installment_plans" ADD CONSTRAINT "installment_plans_enrollmentId_fkey" FOREIGN KEY ("enrollmentId") REFERENCES "enrollments"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "installment_dues" ADD CONSTRAINT "installment_dues_installmentPlanId_fkey" FOREIGN KEY ("installmentPlanId") REFERENCES "installment_plans"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "waitlist_entries" ADD CONSTRAINT "waitlist_entries_slotId_fkey" FOREIGN KEY ("slotId") REFERENCES "slots"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "waitlist_entries" ADD CONSTRAINT "waitlist_entries_enrollmentId_fkey" FOREIGN KEY ("enrollmentId") REFERENCES "enrollments"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "waitlist_entries" ADD CONSTRAINT "waitlist_entries_traineeUserId_fkey" FOREIGN KEY ("traineeUserId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "promo_redemptions" ADD CONSTRAINT "promo_redemptions_promoCodeId_fkey" FOREIGN KEY ("promoCodeId") REFERENCES "promo_codes"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "promo_redemptions" ADD CONSTRAINT "promo_redemptions_enrollmentId_fkey" FOREIGN KEY ("enrollmentId") REFERENCES "enrollments"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "promo_redemptions" ADD CONSTRAINT "promo_redemptions_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "support_tickets" ADD CONSTRAINT "support_tickets_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "branches"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "support_tickets" ADD CONSTRAINT "support_tickets_requesterId_fkey" FOREIGN KEY ("requesterId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "support_tickets" ADD CONSTRAINT "support_tickets_assigneeId_fkey" FOREIGN KEY ("assigneeId") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "feedback_ratings" ADD CONSTRAINT "feedback_ratings_traineeProfileId_fkey" FOREIGN KEY ("traineeProfileId") REFERENCES "trainee_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "feedback_ratings" ADD CONSTRAINT "feedback_ratings_trainerUserId_fkey" FOREIGN KEY ("trainerUserId") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "feedback_ratings" ADD CONSTRAINT "feedback_ratings_courseId_fkey" FOREIGN KEY ("courseId") REFERENCES "courses"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "feedback_ratings" ADD CONSTRAINT "feedback_ratings_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "training_sessions"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "vehicles" ADD CONSTRAINT "vehicles_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "branches"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "vehicle_status_history" ADD CONSTRAINT "vehicle_status_history_vehicleId_fkey" FOREIGN KEY ("vehicleId") REFERENCES "vehicles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "vehicle_status_history" ADD CONSTRAINT "vehicle_status_history_actorUserId_fkey" FOREIGN KEY ("actorUserId") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "vehicle_documents" ADD CONSTRAINT "vehicle_documents_vehicleId_fkey" FOREIGN KEY ("vehicleId") REFERENCES "vehicles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "odometer_status_logs" ADD CONSTRAINT "odometer_status_logs_vehicleId_fkey" FOREIGN KEY ("vehicleId") REFERENCES "vehicles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "odometer_status_logs" ADD CONSTRAINT "odometer_status_logs_trainerUserId_fkey" FOREIGN KEY ("trainerUserId") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "odometer_status_logs" ADD CONSTRAINT "odometer_status_logs_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "training_sessions"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "odometer_status_logs" ADD CONSTRAINT "odometer_status_logs_reviewedById_fkey" FOREIGN KEY ("reviewedById") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "odometer_status_logs" ADD CONSTRAINT "odometer_status_logs_supersedesLogId_fkey" FOREIGN KEY ("supersedesLogId") REFERENCES "odometer_status_logs"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "trainer_vehicle_status_logs" ADD CONSTRAINT "trainer_vehicle_status_logs_vehicleId_fkey" FOREIGN KEY ("vehicleId") REFERENCES "vehicles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "trainer_vehicle_status_logs" ADD CONSTRAINT "trainer_vehicle_status_logs_trainerProfileId_fkey" FOREIGN KEY ("trainerProfileId") REFERENCES "trainer_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fuel_price_tariffs" ADD CONSTRAINT "fuel_price_tariffs_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fuel_requests" ADD CONSTRAINT "fuel_requests_vehicleId_fkey" FOREIGN KEY ("vehicleId") REFERENCES "vehicles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fuel_requests" ADD CONSTRAINT "fuel_requests_trainerUserId_fkey" FOREIGN KEY ("trainerUserId") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fuel_requests" ADD CONSTRAINT "fuel_requests_approvedById_fkey" FOREIGN KEY ("approvedById") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "modules" ADD CONSTRAINT "modules_courseId_fkey" FOREIGN KEY ("courseId") REFERENCES "courses"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lessons" ADD CONSTRAINT "lessons_moduleId_fkey" FOREIGN KEY ("moduleId") REFERENCES "modules"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lesson_progress" ADD CONSTRAINT "lesson_progress_lessonId_fkey" FOREIGN KEY ("lessonId") REFERENCES "lessons"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lesson_progress" ADD CONSTRAINT "lesson_progress_traineeProfileId_fkey" FOREIGN KEY ("traineeProfileId") REFERENCES "trainee_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "resource_library_items" ADD CONSTRAINT "resource_library_items_supersededById_fkey" FOREIGN KEY ("supersededById") REFERENCES "resource_library_items"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "exams" ADD CONSTRAINT "exams_courseId_fkey" FOREIGN KEY ("courseId") REFERENCES "courses"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "exam_attempts" ADD CONSTRAINT "exam_attempts_examId_fkey" FOREIGN KEY ("examId") REFERENCES "exams"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "exam_attempts" ADD CONSTRAINT "exam_attempts_traineeProfileId_fkey" FOREIGN KEY ("traineeProfileId") REFERENCES "trainee_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "work_orders" ADD CONSTRAINT "work_orders_vehicleId_fkey" FOREIGN KEY ("vehicleId") REFERENCES "vehicles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "work_orders" ADD CONSTRAINT "work_orders_mechanicId_fkey" FOREIGN KEY ("mechanicId") REFERENCES "employee_profiles"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "work_orders" ADD CONSTRAINT "work_orders_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "maintenance_records" ADD CONSTRAINT "maintenance_records_vehicleId_fkey" FOREIGN KEY ("vehicleId") REFERENCES "vehicles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "maintenance_records" ADD CONSTRAINT "maintenance_records_workOrderId_fkey" FOREIGN KEY ("workOrderId") REFERENCES "work_orders"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "maintenance_records" ADD CONSTRAINT "maintenance_records_clearedById_fkey" FOREIGN KEY ("clearedById") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "work_order_part_usages" ADD CONSTRAINT "work_order_part_usages_workOrderId_fkey" FOREIGN KEY ("workOrderId") REFERENCES "work_orders"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "work_order_part_usages" ADD CONSTRAINT "work_order_part_usages_partsInventoryId_fkey" FOREIGN KEY ("partsInventoryId") REFERENCES "parts_inventory"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tyre_registry" ADD CONSTRAINT "tyre_registry_vehicleId_fkey" FOREIGN KEY ("vehicleId") REFERENCES "vehicles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "branches" ADD CONSTRAINT "branches_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "yards" ADD CONSTRAINT "yards_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "branches"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "branch_memberships" ADD CONSTRAINT "branch_memberships_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "branches"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "branch_memberships" ADD CONSTRAINT "branch_memberships_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "trainee_profiles" ADD CONSTRAINT "trainee_profiles_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "trainer_profiles" ADD CONSTRAINT "trainer_profiles_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "employee_profiles" ADD CONSTRAINT "employee_profiles_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "employee_profiles" ADD CONSTRAINT "employee_profiles_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "branches"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "guardian_links" ADD CONSTRAINT "guardian_links_guardianUserId_fkey" FOREIGN KEY ("guardianUserId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "guardian_links" ADD CONSTRAINT "guardian_links_traineeUserId_fkey" FOREIGN KEY ("traineeUserId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "accident_reports" ADD CONSTRAINT "accident_reports_vehicleId_fkey" FOREIGN KEY ("vehicleId") REFERENCES "vehicles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "accident_reports" ADD CONSTRAINT "accident_reports_trainerUserId_fkey" FOREIGN KEY ("trainerUserId") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "accident_reports" ADD CONSTRAINT "accident_reports_traineeUserId_fkey" FOREIGN KEY ("traineeUserId") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "accident_reports" ADD CONSTRAINT "accident_reports_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "training_sessions"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "accident_reports" ADD CONSTRAINT "accident_reports_confirmedById_fkey" FOREIGN KEY ("confirmedById") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "accident_photos" ADD CONSTRAINT "accident_photos_accidentReportId_fkey" FOREIGN KEY ("accidentReportId") REFERENCES "accident_reports"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "near_miss_reports" ADD CONSTRAINT "near_miss_reports_trainerProfileId_fkey" FOREIGN KEY ("trainerProfileId") REFERENCES "trainer_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "safety_reviews" ADD CONSTRAINT "safety_reviews_trainerProfileId_fkey" FOREIGN KEY ("trainerProfileId") REFERENCES "trainer_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "safety_reviews" ADD CONSTRAINT "safety_reviews_reviewerUserId_fkey" FOREIGN KEY ("reviewerUserId") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "safety_appeals" ADD CONSTRAINT "safety_appeals_safetyReviewId_fkey" FOREIGN KEY ("safetyReviewId") REFERENCES "safety_reviews"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "safety_appeals" ADD CONSTRAINT "safety_appeals_secondReviewerId_fkey" FOREIGN KEY ("secondReviewerId") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pricing_rules" ADD CONSTRAINT "pricing_rules_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "branches"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pricing_rules" ADD CONSTRAINT "pricing_rules_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "slots" ADD CONSTRAINT "slots_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "branches"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "slots" ADD CONSTRAINT "slots_yardId_fkey" FOREIGN KEY ("yardId") REFERENCES "yards"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "slots" ADD CONSTRAINT "slots_pricingRuleId_fkey" FOREIGN KEY ("pricingRuleId") REFERENCES "pricing_rules"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "bookings" ADD CONSTRAINT "bookings_enrollmentId_fkey" FOREIGN KEY ("enrollmentId") REFERENCES "enrollments"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "bookings" ADD CONSTRAINT "bookings_slotId_fkey" FOREIGN KEY ("slotId") REFERENCES "slots"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "bookings" ADD CONSTRAINT "bookings_traineeUserId_fkey" FOREIGN KEY ("traineeUserId") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "bookings" ADD CONSTRAINT "bookings_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "training_sessions"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "training_sessions" ADD CONSTRAINT "training_sessions_trainerUserId_fkey" FOREIGN KEY ("trainerUserId") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "training_sessions" ADD CONSTRAINT "training_sessions_traineeUserId_fkey" FOREIGN KEY ("traineeUserId") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "training_sessions" ADD CONSTRAINT "training_sessions_vehicleId_fkey" FOREIGN KEY ("vehicleId") REFERENCES "vehicles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "training_sessions" ADD CONSTRAINT "training_sessions_yardId_fkey" FOREIGN KEY ("yardId") REFERENCES "yards"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "training_sessions" ADD CONSTRAINT "training_sessions_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "session_override_logs" ADD CONSTRAINT "session_override_logs_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "training_sessions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "session_override_logs" ADD CONSTRAINT "session_override_logs_actorUserId_fkey" FOREIGN KEY ("actorUserId") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "session_substitutions" ADD CONSTRAINT "session_substitutions_originalSessionId_fkey" FOREIGN KEY ("originalSessionId") REFERENCES "training_sessions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "session_substitutions" ADD CONSTRAINT "session_substitutions_replacementSessionId_fkey" FOREIGN KEY ("replacementSessionId") REFERENCES "training_sessions"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "session_substitutions" ADD CONSTRAINT "session_substitutions_originalVehicleId_fkey" FOREIGN KEY ("originalVehicleId") REFERENCES "vehicles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "session_substitutions" ADD CONSTRAINT "session_substitutions_replacementVehicleId_fkey" FOREIGN KEY ("replacementVehicleId") REFERENCES "vehicles"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "session_substitutions" ADD CONSTRAINT "session_substitutions_performedById_fkey" FOREIGN KEY ("performedById") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "trainer_availability" ADD CONSTRAINT "trainer_availability_trainerProfileId_fkey" FOREIGN KEY ("trainerProfileId") REFERENCES "trainer_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "trip_logs" ADD CONSTRAINT "trip_logs_vehicleId_fkey" FOREIGN KEY ("vehicleId") REFERENCES "vehicles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "trip_logs" ADD CONSTRAINT "trip_logs_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "training_sessions"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "geofences" ADD CONSTRAINT "geofences_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "branches"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "geofences" ADD CONSTRAINT "geofences_yardId_fkey" FOREIGN KEY ("yardId") REFERENCES "yards"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "geofence_breaches" ADD CONSTRAINT "geofence_breaches_geofenceId_fkey" FOREIGN KEY ("geofenceId") REFERENCES "geofences"("id") ON DELETE CASCADE ON UPDATE CASCADE;
