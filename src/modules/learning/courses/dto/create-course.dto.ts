import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import {
  LearningMaterialKind,
  LicenseCategory,
  LicenseClass,
} from '../../../../../prisma/generated/client';

export class CreateCourseDto {
  @ApiProperty({ example: 'Theory of Driving — Auto' })
  @IsString()
  @MinLength(3)
  @MaxLength(200)
  title: string;

  @ApiProperty({ enum: LicenseCategory })
  @IsEnum(LicenseCategory)
  licenseCategory: LicenseCategory;

  @ApiPropertyOptional({
    enum: LicenseClass,
    description: 'Defaults from licenseCategory (AUTO→B, HEZEB_ANDE→C)',
  })
  @IsOptional()
  @IsEnum(LicenseClass)
  licenseClass?: LicenseClass;

  @ApiPropertyOptional({
    enum: LearningMaterialKind,
    default: LearningMaterialKind.OFFICIAL_THEORY,
  })
  @IsOptional()
  @IsEnum(LearningMaterialKind)
  materialKind?: LearningMaterialKind;

  @ApiPropertyOptional({
    description: 'BCP-47-ish language code (en, am, om, ...)',
    default: 'en',
  })
  @IsOptional()
  @IsString()
  @MaxLength(16)
  language?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(10_000)
  description?: string;

  @ApiPropertyOptional({ description: 'Defaults to 1', default: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  version?: number;
}
