import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import {
  ContentPublishStatus,
  LearningMaterialKind,
  LicenseCategory,
  LicenseClass,
} from '../../../../../prisma/generated/client';

export class ListCoursesQueryDto {
  @ApiPropertyOptional({
    description:
      'Staff only. Trainees always receive published courses regardless of this value.',
    enum: ContentPublishStatus,
  })
  @IsOptional()
  @IsEnum(ContentPublishStatus)
  status?: ContentPublishStatus;

  @ApiPropertyOptional({ enum: LicenseCategory })
  @IsOptional()
  @IsEnum(LicenseCategory)
  licenseCategory?: LicenseCategory;

  @ApiPropertyOptional({ enum: LicenseClass })
  @IsOptional()
  @IsEnum(LicenseClass)
  licenseClass?: LicenseClass;

  @ApiPropertyOptional({ enum: LearningMaterialKind })
  @IsOptional()
  @IsEnum(LearningMaterialKind)
  materialKind?: LearningMaterialKind;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(16)
  language?: string;

  @ApiPropertyOptional({
    description: 'Case-insensitive title/description search',
  })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  search?: string;

  @ApiPropertyOptional({ default: 20, maximum: 100 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;

  @ApiPropertyOptional({ default: 0 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  offset?: number;
}
