import { Module } from '@nestjs/common';
import { AuthModule } from '../../auth/auth.module';
import { PrismaModule } from '../../prisma/prisma.module';
import { PermissionModule } from '../permission/permission.module';
import { FinancialLedgerOpsModule } from '../financial/financial-ledger-ops.module';
import { TrainingPackageController } from './catalog/training-package.controller';
import { TrainingPackageService } from './catalog/training-package.service';
import { EnrollmentDocumentController } from './documents/enrollment-document.controller';
import { EnrollmentDocumentService } from './documents/enrollment-document.service';
import { OnlineEnrollmentController } from './online/online-enrollment.controller';
import { OnlineEnrollmentService } from './online/online-enrollment.service';
import { TraineeProfileController } from './profile/trainee-profile.controller';
import { TraineeProfileService } from './profile/trainee-profile.service';
import { EnrollmentActivationService } from './shared/enrollment-activation.service';
import { EnrollmentRepository } from './shared/enrollment.repository';
import { WalkInEnrollmentController } from './walk-in/walk-in-enrollment.controller';
import { WalkInEnrollmentService } from './walk-in/walk-in-enrollment.service';

/**
 * DSIMS enrollment domain: trainee signup onboarding, online enrollment,
 * walk-in registration, document review, and activation.
 */
@Module({
  imports: [
    PrismaModule,
    PermissionModule,
    AuthModule,
    FinancialLedgerOpsModule,
  ],
  controllers: [
    TraineeProfileController,
    TrainingPackageController,
    OnlineEnrollmentController,
    WalkInEnrollmentController,
    EnrollmentDocumentController,
  ],
  providers: [
    EnrollmentRepository,
    EnrollmentActivationService,
    TraineeProfileService,
    TrainingPackageService,
    OnlineEnrollmentService,
    EnrollmentDocumentService,
    WalkInEnrollmentService,
  ],
  exports: [
    EnrollmentRepository,
    EnrollmentActivationService,
    TraineeProfileService,
    OnlineEnrollmentService,
    WalkInEnrollmentService,
  ],
})
export class EnrollmentModule {}
