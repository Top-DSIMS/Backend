import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import {
  LicenseCategory,
  LicenseClass,
} from '../../../../../prisma/generated/client';

export class UpdateExamDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  title?: string;

  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @IsUUID()
  courseId?: string | null;

  @ApiPropertyOptional({ enum: LicenseCategory, nullable: true })
  @IsOptional()
  @IsEnum(LicenseCategory)
  licenseCategory?: LicenseCategory | null;

  @ApiPropertyOptional({ enum: LicenseClass, nullable: true })
  @IsOptional()
  @IsEnum(LicenseClass)
  licenseClass?: LicenseClass | null;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(16)
  language?: string;

  @ApiPropertyOptional({ minimum: 1, maximum: 100 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  passThreshold?: number;

  @ApiPropertyOptional({ minimum: 1, maximum: 240, nullable: true })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(240)
  durationMin?: number | null;

  @ApiPropertyOptional({ minimum: 1, maximum: 200, nullable: true })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(200)
  questionCount?: number | null;
}
