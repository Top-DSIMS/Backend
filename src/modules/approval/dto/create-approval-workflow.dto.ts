import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  MinLength,
} from 'class-validator';

export class CreateApprovalWorkflowDto {
  @ApiProperty({ example: 'Project Approval (Directorate → Minister)' })
  @IsString()
  @MinLength(1)
  @MaxLength(255)
  name: string;

  @ApiPropertyOptional({ description: 'Workflow description' })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiProperty({
    description: 'Scope: GLOBAL or WORKSPACE',
    example: 'WORKSPACE',
  })
  @IsString()
  scopeType: string;

  @ApiPropertyOptional({
    description: 'Required when scopeType is WORKSPACE',
  })
  @IsOptional()
  @IsUUID()
  workspaceId?: string;

  @ApiPropertyOptional({
    description: 'Stages to create with the workflow (order = array index + 1)',
    type: [Object],
  })
  @IsOptional()
  stages?: Array<{
    name: string;
    description?: string;
    authorityBundleId?: string;
    approverUserId?: string;
    requireAllApprovers?: boolean;
  }>;
}
