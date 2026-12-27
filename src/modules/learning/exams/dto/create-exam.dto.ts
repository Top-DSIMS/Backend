import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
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

export class CreateExamDto {
  @ApiProperty({ example: 'Auto Theory Mock Exam' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  title!: string;

  @ApiPropertyOptional({ description: 'Optional course UUID to draw from' })
  @IsOptional()
  @IsUUID()
  courseId?: string;

  @ApiPropertyOptional({ enum: LicenseCategory })
  @IsOptional()
  @IsEnum(LicenseCategory)
  licenseCategory?: LicenseCategory;

  @ApiPropertyOptional({ enum: LicenseClass })
  @IsOptional()
  @IsEnum(LicenseClass)
  licenseClass?: LicenseClass;

  @ApiPropertyOptional({ default: 'en' })
  @IsOptional()
  @IsString()
  @MaxLength(16)
  language?: string;

  @ApiPropertyOptional({
    default: 70,
    minimum: 1,
    maximum: 100,
    description: 'Passing percentage threshold (matches schema default 70)',
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  passThreshold?: number;

  @ApiPropertyOptional({ minimum: 1, maximum: 240 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(240)
  durationMin?: number;

  @ApiPropertyOptional({
    minimum: 1,
    maximum: 200,
    description: 'Number of questions sampled per mock exam attempt',
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(200)
  questionCount?: number;
}
