import { Module, forwardRef } from '@nestjs/common';
import { AuthModule } from '../../auth/auth.module';
import { PrismaModule } from '../../prisma/prisma.module';
import { PermissionModule } from '../permission/permission.module';
import { FinancialLedgerOpsModule } from '../financial/financial-ledger-ops.module';
import { DocumentModule } from '../document/document.module';
import { StorageModule } from '../storage/storage.module';
import { LearningModule } from '../learning/learning.module';
import { NotificationModule } from '../notification/notification.module';
import { OpsNotifyService } from '../operations/ops-notify.service';
import { TrainingPackageController } from './catalog/training-package.controller';
import { TrainingPackageService } from './catalog/training-package.service';
import { TrainingClassController } from './classes/training-class.controller';
import { TrainingClassService } from './classes/training-class.service';
import { EnrollmentDocumentController } from './documents/enrollment-document.controller';
import { EnrollmentDocumentService } from './documents/enrollment-document.service';
import { EnrollmentStatusService } from './history/enrollment-status.service';
import { EnrollmentTheoryService } from './history/enrollment-theory.service';
import { OnlineEnrollmentController } from './online/online-enrollment.controller';
import { OnlineEnrollmentService } from './online/online-enrollment.service';
import { EnrollmentPaymentService } from './payments/enrollment-payment.service';
import { EnrollmentPricingController } from './pricing/enrollment-pricing.controller';
import { EnrollmentPricingService } from './pricing/enrollment-pricing.service';
import { StudentController } from './profile/student.controller';
import { TraineeProfileController } from './profile/trainee-profile.controller';
import { TraineeProfileService } from './profile/trainee-profile.service';
import { PromoController } from './promos/promo.controller';
import { PromoService } from './promos/promo.service';
import { ReferralController } from './referrals/referral.controller';
import { ReferralService } from './referrals/referral.service';
import { EnrollmentActivationService } from './shared/enrollment-activation.service';
import { EnrollmentCreateService } from './shared/enrollment-create.service';
import { EnrollmentRepository } from './shared/enrollment.repository';
import { WalkInEnrollmentController } from './walk-in/walk-in-enrollment.controller';
import { WalkInEnrollmentService } from './walk-in/walk-in-enrollment.service';

/**
 * DSIMS enrollment domain: trainee signup onboarding, online enrollment,
 * walk-in registration, document review, pricing, payments, class formation,
 * and Feature 1 status history.
 */
@Module({
  imports: [
    PrismaModule,
    PermissionModule,
    AuthModule,
    FinancialLedgerOpsModule,
    forwardRef(() => LearningModule),
    NotificationModule,
    DocumentModule,
    StorageModule,
  ],
  controllers: [
    TraineeProfileController,
    StudentController,
    TrainingPackageController,
    OnlineEnrollmentController,
    WalkInEnrollmentController,
    EnrollmentDocumentController,
    TrainingClassController,
    EnrollmentPricingController,
    PromoController,
    ReferralController,
  ],
  providers: [
    EnrollmentRepository,
    EnrollmentActivationService,
    EnrollmentCreateService,
    TraineeProfileService,
    TrainingPackageService,
    OnlineEnrollmentService,
    EnrollmentDocumentService,
    WalkInEnrollmentService,
    EnrollmentPricingService,
    EnrollmentPaymentService,
    TrainingClassService,
    PromoService,
    ReferralService,
    EnrollmentStatusService,
    EnrollmentTheoryService,
    OpsNotifyService,
  ],
  exports: [
    EnrollmentRepository,
    EnrollmentPaymentService,
    EnrollmentActivationService,
    TraineeProfileService,
    OnlineEnrollmentService,
    WalkInEnrollmentService,
    EnrollmentTheoryService,
  ],
})
export class EnrollmentModule {}
