import { Module } from '@nestjs/common';
import { PermissionModule } from '../permission/permission.module';
import { StorageConfigService } from './storage-config.service';
import { StorageController } from './storage.controller';
import { StorageDeleteService } from './storage-delete.service';
import { StoragePathService } from './storage-path.service';
import { StorageSaveService } from './storage-save.service';
import { StorageUtilityService } from './storage-utility.service';

@Module({
  imports: [PermissionModule],
  controllers: [StorageController],
  providers: [
    StorageConfigService,
    StoragePathService,
    StorageSaveService,
    StorageDeleteService,
    StorageUtilityService,
  ],
  exports: [
    StorageConfigService,
    StoragePathService,
    StorageSaveService,
    StorageDeleteService,
    StorageUtilityService,
  ],
})
export class StorageModule {}
