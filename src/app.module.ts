import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_GUARD, APP_INTERCEPTOR } from '@nestjs/core';
import { ThrottlerModule } from '@nestjs/throttler';
import { BetterAuthGuard } from './auth/better-auth.guard';
import { AuthModule } from './auth/auth.module';
import {
  UserThrottlerGuard,
  userThrottlerOptions,
} from './common/guards/user-throttler.guard';
import { HealthModule } from './health/health.module';
import { LoggerModule } from './logger/logger.module';
import { PrismaModule } from './prisma/prisma.module';
import { AbacModule } from './permission/abac/abac.module';
import { AdminModule } from './modules/admin/admin.module';
import { AnnouncementModule } from './modules/announcement/announcement.module';
import { ApprovalModule } from './modules/approval/approval.module';
import { AuditModule } from './modules/audit/audit.module';
import { DocumentModule } from './modules/document/document.module';
import { GroupModule } from './modules/group/group.module';
import { StorageModule } from './modules/storage/storage.module';
import { NotificationModule } from './modules/notification/notification.module';
import { OrganizationModule } from './modules/organization/organization.module';
import { PermissionModule } from './modules/permission/permission.module';
import { SystemSettingsModule } from './modules/system-settings/system-settings.module';
import { FinancialModule } from './modules/financial/financial.module';
import { EnrollmentModule } from './modules/enrollment/enrollment.module';
import { LearningModule } from './modules/learning/learning.module';
import { PracticalTrainingModule } from './modules/practical-training/practical-training.module';
import { ReportsModule } from './modules/reports/reports.module';
import { TransportAuthorityModule } from './modules/transport-authority/transport-authority.module';
import { FleetModule } from './modules/fleet/fleet.module';
import { FuelModule } from './modules/fuel/fuel.module';
import { MaintenanceModule } from './modules/maintenance/maintenance.module';
import { SafetyModule } from './modules/safety/safety.module';
import { OperationsModule } from './modules/operations/operations.module';
import { UserModule } from './modules/user/user.module';
import { NotificationSenderModule } from './modules/notification-sender/notification-sender.module';
import { AppCacheModule } from './modules/cache/cache.module';
import { QueueModule } from './modules/queue/queue.module';
import { MailerModule } from './modules/mailer/mailer.module';
import { FeatureFlagModule } from './modules/feature-flag/feature-flag.module';
import { AuditLogInterceptor } from './common/interceptors/audit-log.interceptor';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    AppCacheModule,
    QueueModule.register(),
    MailerModule,
    FeatureFlagModule,
    // Global Nest cap (100/min). Auth uses stricter `@Throttle` + Better Auth mount limiter — README "Rate limiting (layered)".
    ThrottlerModule.forRoot(userThrottlerOptions),
    PrismaModule,
    LoggerModule,
    HealthModule,
    AuthModule,
    AbacModule,
    NotificationSenderModule,
    UserModule,
    StorageModule,
    DocumentModule,
    ApprovalModule,
    AnnouncementModule,
    NotificationModule,
    AuditModule,
    OrganizationModule,
    PermissionModule,
    AdminModule,
    GroupModule,
    SystemSettingsModule,
    FinancialModule,
    EnrollmentModule,
    LearningModule,
    PracticalTrainingModule,
    ReportsModule,
    TransportAuthorityModule,
    FleetModule,
    FuelModule,
    MaintenanceModule,
    SafetyModule,
    OperationsModule,
  ],
  providers: [
    {
      provide: APP_GUARD,
      useClass: BetterAuthGuard,
    },
    {
      provide: APP_GUARD,
      useClass: UserThrottlerGuard,
    },
    {
      provide: APP_INTERCEPTOR,
      useClass: AuditLogInterceptor,
    },
  ],
})
export class AppModule {}
