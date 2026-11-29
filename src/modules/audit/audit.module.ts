import { Module } from '@nestjs/common';
import { PermissionModule } from '../permission/permission.module';
import { AuditController } from './audit.controller';
import { AuditReadService } from './audit-read.service';
import { AuditService } from './audit.service';

@Module({
  imports: [PermissionModule],
  controllers: [AuditController],
  providers: [AuditService, AuditReadService],
  exports: [AuditService, AuditReadService],
})
export class AuditModule {}
