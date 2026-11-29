import { Module } from '@nestjs/common';
import { NotificationModule } from '../notification/notification.module';
import { PermissionModule } from '../permission/permission.module';
import { ApprovalController } from './approval.controller';
import { ApprovalRepository } from './approval.repository';
import { ApprovalService } from './approval.service';
import { ApprovalWorkflowController } from './approval-workflow.controller';

@Module({
  imports: [NotificationModule, PermissionModule],
  controllers: [ApprovalController, ApprovalWorkflowController],
  providers: [ApprovalService, ApprovalRepository],
  exports: [ApprovalService],
})
export class ApprovalModule {}
