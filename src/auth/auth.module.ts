import { Module } from '@nestjs/common';
import { LoggerService } from '../logger/logger.service';
import { MailerModule } from '../modules/mailer/mailer.module';
import { MailerService } from '../modules/mailer/mailer.service';
import { PrismaModule } from '../prisma/prisma.module';
import { PrismaService } from '../prisma/prisma.service';
import { AUTH_INSTANCE, createAuth } from './auth.config';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { AuthUserLoaderService } from './auth-user.loader';
import { BetterAuthGuard } from './better-auth.guard';
import { BetterAuthRateLimitService } from './better-auth-rate-limit.service';
import { AuthRateLimitGuard } from './auth-rate-limit.guard';
import { passwordResetMailer } from './password-reset.mailer';
import { MeController } from './me.controller';
import { NotificationModule } from '../modules/notification/notification.module';

@Module({
  imports: [PrismaModule, MailerModule, NotificationModule],
  controllers: [AuthController, MeController],
  providers: [
    AuthService,
    AuthUserLoaderService,
    BetterAuthGuard,
    BetterAuthRateLimitService,
    AuthRateLimitGuard,
    {
      provide: AUTH_INSTANCE,
      useFactory: (
        prisma: PrismaService,
        mailer: MailerService,
        logger: LoggerService,
      ) => createAuth(prisma.client, passwordResetMailer(mailer, logger)),
      inject: [PrismaService, MailerService, LoggerService],
    },
  ],
  exports: [
    AuthService,
    AuthUserLoaderService,
    BetterAuthGuard,
    BetterAuthRateLimitService,
  ],
})
export class AuthModule {}
