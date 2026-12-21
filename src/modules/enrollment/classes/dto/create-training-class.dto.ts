import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import { LicenseCategory } from '../../../../../prisma/generated/client';
import { TRAINING_CLASS_CAPACITY } from '../../shared/enrollment.constants';

export class CreateTrainingClassDto {
  @ApiProperty()
  @IsUUID()
  branchId: string;

  @ApiProperty({ enum: LicenseCategory })
  @IsEnum(LicenseCategory)
  licenseCategory: LicenseCategory;

  @ApiProperty({ example: 'Auto Batch 12' })
  @IsString()
  @MinLength(1)
  @MaxLength(120)
  name: string;

  @ApiPropertyOptional({ default: TRAINING_CLASS_CAPACITY })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(TRAINING_CLASS_CAPACITY)
  capacity?: number;
}
