import { Module } from '@nestjs/common';
import { PermissionModule } from '../permission/permission.module';
import { TransportAuthorityController } from './transport-authority.controller';
import { TransportAuthorityRepository } from './transport-authority.repository';
import { TransportAuthorityService } from './transport-authority.service';

@Module({
  imports: [PermissionModule],
  controllers: [TransportAuthorityController],
  providers: [TransportAuthorityService, TransportAuthorityRepository],
  exports: [TransportAuthorityService],
})
export class TransportAuthorityModule {}
