-- Reports and management dashboard
CREATE TYPE "ReportType" AS ENUM (
  'ENROLLMENT_SUMMARY','FINANCIAL_SUMMARY','PAYMENT_OVERDUE','ATTENDANCE_SUMMARY',
  'TRAINING_UTILIZATION','FUEL_EXPENDITURE','MAINTENANCE_COMPLIANCE','SAFETY_ACCIDENTS',
  'STUDENT_PROGRESS','TRAINER_PERFORMANCE','TRANSPORT_AUTHORITY_SUBMISSION','AUDIT_LOG'
);
CREATE TYPE "ReportRunStatus" AS ENUM ('PENDING','COMPLETED','FAILED');
CREATE TYPE "ReportScheduleFrequency" AS ENUM ('DAILY','WEEKLY','MONTHLY');

CREATE TABLE "report_runs" (
  "id" TEXT NOT NULL,
  "referenceId" TEXT NOT NULL,
  "reportType" "ReportType" NOT NULL,
  "requestedById" TEXT,
  "scope" VARCHAR(50),
  "parameters" JSONB,
  "status" "ReportRunStatus" NOT NULL DEFAULT 'COMPLETED',
  "resultSummary" JSONB,
  "format" VARCHAR(20) NOT NULL DEFAULT 'JSON',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "completedAt" TIMESTAMP(3),
  CONSTRAINT "report_runs_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "report_runs_referenceId_key" UNIQUE ("referenceId"),
  CONSTRAINT "report_runs_requestedById_fkey" FOREIGN KEY ("requestedById") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE
);
CREATE INDEX "report_runs_reportType_idx" ON "report_runs"("reportType");
CREATE INDEX "report_runs_requestedById_idx" ON "report_runs"("requestedById");
CREATE INDEX "report_runs_createdAt_idx" ON "report_runs"("createdAt");

CREATE TABLE "report_schedules" (
  "id" TEXT NOT NULL,
  "referenceId" TEXT NOT NULL,
  "reportType" "ReportType" NOT NULL,
  "frequency" "ReportScheduleFrequency" NOT NULL DEFAULT 'WEEKLY',
  "cronExpression" VARCHAR(100),
  "recipients" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  "filters" JSONB,
  "isActive" BOOLEAN NOT NULL DEFAULT true,
  "createdById" TEXT,
  "lastRunAt" TIMESTAMP(3),
  "nextRunAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "report_schedules_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "report_schedules_referenceId_key" UNIQUE ("referenceId"),
  CONSTRAINT "report_schedules_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE
);
CREATE INDEX "report_schedules_reportType_idx" ON "report_schedules"("reportType");
CREATE INDEX "report_schedules_isActive_idx" ON "report_schedules"("isActive");

-- Government / Transport authority
CREATE TYPE "TransportAuthoritySubmissionStatus" AS ENUM ('DRAFT','SUBMITTED','ACKNOWLEDGED','REJECTED','COMPLETED');
CREATE TYPE "NationalExamResultStatus" AS ENUM ('PENDING','PASSED','FAILED','ABSENT');

CREATE TABLE "transport_authority_submissions" (
  "id" TEXT NOT NULL,
  "referenceId" TEXT NOT NULL,
  "branchId" TEXT,
  "submittedById" TEXT,
  "submissionDate" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "status" "TransportAuthoritySubmissionStatus" NOT NULL DEFAULT 'DRAFT',
  "authorityName" VARCHAR(255),
  "authorityEmail" VARCHAR(255),
  "notes" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "transport_authority_submissions_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "transport_authority_submissions_referenceId_key" UNIQUE ("referenceId"),
  CONSTRAINT "transport_authority_submissions_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "branches"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT "transport_authority_submissions_submittedById_fkey" FOREIGN KEY ("submittedById") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE
);
CREATE INDEX "transport_authority_submissions_branchId_idx" ON "transport_authority_submissions"("branchId");
CREATE INDEX "transport_authority_submissions_submittedById_idx" ON "transport_authority_submissions"("submittedById");
CREATE INDEX "transport_authority_submissions_status_idx" ON "transport_authority_submissions"("status");
CREATE INDEX "transport_authority_submissions_submissionDate_idx" ON "transport_authority_submissions"("submissionDate");

CREATE TABLE "transport_authority_submission_students" (
  "id" TEXT NOT NULL,
  "submissionId" TEXT NOT NULL,
  "enrollmentId" TEXT,
  "traineeProfileId" TEXT,
  "fullName" VARCHAR(255) NOT NULL,
  "registrationNumber" VARCHAR(100),
  "licenseClass" "LicenseClass" NOT NULL,
  "licenseCategory" "LicenseCategory" NOT NULL DEFAULT 'AUTO',
  "nationalId" VARCHAR(100),
  "dateOfBirth" TIMESTAMP(3),
  "phoneNumber" VARCHAR(50),
  "email" VARCHAR(255),
  "trainingCompletedAt" TIMESTAMP(3),
  "examDate" TIMESTAMP(3),
  "examResult" "NationalExamResultStatus" NOT NULL DEFAULT 'PENDING',
  "examScore" DECIMAL(10,2),
  "notes" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "transport_authority_submission_students_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "transport_authority_submission_students_submissionId_fkey" FOREIGN KEY ("submissionId") REFERENCES "transport_authority_submissions"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "transport_authority_submission_students_enrollmentId_fkey" FOREIGN KEY ("enrollmentId") REFERENCES "enrollments"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT "transport_authority_submission_students_traineeProfileId_fkey" FOREIGN KEY ("traineeProfileId") REFERENCES "trainee_profiles"("id") ON DELETE SET NULL ON UPDATE CASCADE
);
CREATE INDEX "transport_authority_submission_students_submissionId_idx" ON "transport_authority_submission_students"("submissionId");
CREATE INDEX "transport_authority_submission_students_enrollmentId_idx" ON "transport_authority_submission_students"("enrollmentId");
CREATE INDEX "transport_authority_submission_students_traineeProfileId_idx" ON "transport_authority_submission_students"("traineeProfileId");
CREATE INDEX "transport_authority_submission_students_examResult_idx" ON "transport_authority_submission_students"("examResult");
