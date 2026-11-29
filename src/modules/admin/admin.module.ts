import { Module } from '@nestjs/common';
import { AuthModule } from '../../auth/auth.module';
import { AuditModule } from '../audit/audit.module';
import { UserModule } from '../user/user.module';
import { PermissionModule } from '../permission/permission.module';
import { AdminController } from './admin.controller';
import { AdminRepository } from './admin.repository';
import { AdminService } from './admin.service';
import { AdminUserController } from './admin-user.controller';
import { AdminUserService } from './admin-user.service';

@Module({
  imports: [AuthModule, UserModule, PermissionModule, AuditModule],
  controllers: [AdminController, AdminUserController],
  providers: [AdminService, AdminRepository, AdminUserService],
  exports: [AdminService, AdminUserService],
})
export class AdminModule {}
