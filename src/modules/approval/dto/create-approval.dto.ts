import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsEnum,
  IsOptional,
  IsString,
  IsUUID,
  ValidateIf,
} from 'class-validator';

export enum ApprovalEntityType {
  DOCUMENT = 'DOCUMENT',
  GENERIC = 'GENERIC',
}

export class CreateApprovalDto {
  @ApiProperty({
    description: 'Type of entity this approval request is for',
    enum: ApprovalEntityType,
    example: ApprovalEntityType.DOCUMENT,
  })
  @IsEnum(ApprovalEntityType)
  entityType: ApprovalEntityType;

  @ApiPropertyOptional({
    description:
      'UUID of the entity being submitted for approval (omit for GENERIC)',
    example: 'a1b2c3d4-e5f6-7890-abcd-ef1234567890',
  })
  @ValidateIf((o) => o.entityType === ApprovalEntityType.DOCUMENT)
  @IsString()
  @IsUUID()
  entityId?: string;

  @ApiPropertyOptional({
    description: 'Short title for the approval request',
    example: 'Approve Q1 Infrastructure Project',
  })
  @IsOptional()
  @IsString()
  title?: string;

  @ApiPropertyOptional({
    description: 'Detailed description or justification',
    example: 'Requesting approval for the Q1 infrastructure upgrade project.',
  })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiPropertyOptional({
    description:
      'User who will act as single approver (omit when using approvalWorkflowId)',
    example: 'b2c3d4e5-f6a7-8901-bcde-f12345678901',
  })
  @IsOptional()
  @IsString()
  approverId?: string;

  @ApiPropertyOptional({
    description:
      'When set, request follows this multi-stage workflow instead of single approver',
    example: 'a1b2c3d4-e5f6-7890-abcd-ef1234567890',
  })
  @IsOptional()
  @IsUUID()
  approvalWorkflowId?: string;
}
