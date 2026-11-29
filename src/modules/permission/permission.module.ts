import { Module } from '@nestjs/common';
import { PermissionGuard } from '../../common/guards/permission.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { PermissionController } from './permission.controller';
import { PermissionRepository } from './permission.repository';
import { PermissionResolverService } from './permission-resolver.service';
import { PermissionService } from './permission.service';

@Module({
  controllers: [PermissionController],
  providers: [
    PermissionService,
    PermissionRepository,
    PermissionResolverService,
    PermissionGuard,
    RolesGuard,
  ],
  exports: [
    PermissionService,
    PermissionResolverService,
    PermissionGuard,
    RolesGuard,
  ],
})
export class PermissionModule {}
