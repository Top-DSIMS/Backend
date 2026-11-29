import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { PrismaService } from '../prisma/prisma.service';
import { AUTH_INSTANCE, createAuth } from './auth.config';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { AuthUserLoaderService } from './auth-user.loader';
import { BetterAuthGuard } from './better-auth.guard';
import { BetterAuthRateLimitService } from './better-auth-rate-limit.service';
import { MeController } from './me.controller';
import { NotificationModule } from '../modules/notification/notification.module';

@Module({
  imports: [PrismaModule, NotificationModule],
  controllers: [AuthController, MeController],
  providers: [
    AuthService,
    AuthUserLoaderService,
    BetterAuthGuard,
    BetterAuthRateLimitService,
    {
      provide: AUTH_INSTANCE,
      useFactory: (prisma: PrismaService) => createAuth(prisma.client),
      inject: [PrismaService],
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
