import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsBoolean,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  MinLength,
} from 'class-validator';

export class UpdateApprovalWorkflowStageDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(255)
  name?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  description?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  authorityBundleId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  approverUserId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  requireAllApprovers?: boolean;
}
