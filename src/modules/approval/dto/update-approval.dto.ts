import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsOptional, IsString } from 'class-validator';

export enum ApprovalStatus {
  PENDING = 'PENDING',
  APPROVED = 'APPROVED',
  REJECTED = 'REJECTED',
  CANCELLED = 'CANCELLED',
}

export class UpdateApprovalDto {
  @ApiPropertyOptional({
    description: 'New status for the approval request',
    enum: ApprovalStatus,
    example: ApprovalStatus.APPROVED,
  })
  @IsOptional()
  @IsEnum(ApprovalStatus)
  status?: ApprovalStatus;

  @ApiPropertyOptional({
    description: 'Optional comment from the approver (required when rejecting)',
    example: 'Budget ceiling exceeded — please revise and resubmit.',
  })
  @IsOptional()
  @IsString()
  comment?: string;
}
