-- AlterEnum
CREATE TYPE "RegistrationChannel" AS ENUM ('ONLINE', 'WALK_IN');

-- AlterTable
ALTER TABLE "enrollments" ADD COLUMN "branchId" TEXT,
ADD COLUMN "registrationChannel" "RegistrationChannel" NOT NULL DEFAULT 'ONLINE';

-- CreateIndex
CREATE INDEX "enrollments_branchId_idx" ON "enrollments"("branchId");

-- CreateIndex
CREATE INDEX "enrollments_registrationChannel_idx" ON "enrollments"("registrationChannel");

-- AddForeignKey
ALTER TABLE "enrollments" ADD CONSTRAINT "enrollments_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "branches"("id") ON DELETE SET NULL ON UPDATE CASCADE;
