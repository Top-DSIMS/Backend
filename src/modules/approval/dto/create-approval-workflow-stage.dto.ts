import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsBoolean,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import { IsUserId } from '../../../common/decorators/is-user-id.decorator';

export class CreateApprovalWorkflowStageDto {
  @ApiPropertyOptional({
    description: '1-based order; default is next after existing stages',
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  stageOrder?: number;

  @ApiProperty({ example: 'Directorate Head' })
  @IsString()
  @MinLength(1)
  @MaxLength(255)
  name: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  description?: string;

  @ApiPropertyOptional({
    description: 'Any user with this bundle can approve this stage',
  })
  @IsOptional()
  @IsUUID()
  authorityBundleId?: string;

  @ApiPropertyOptional({
    description: 'Or a single designated approver',
  })
  @IsOptional()
  @IsUserId()
  approverUserId?: string;

  @ApiPropertyOptional({
    description: 'If multiple users have the bundle, require all to approve',
    default: false,
  })
  @IsOptional()
  @IsBoolean()
  requireAllApprovers?: boolean;
}
