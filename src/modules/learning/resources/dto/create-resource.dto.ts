import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsArray,
  IsBoolean,
  IsEnum,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  MinLength,
} from 'class-validator';
import {
  ContentPublishStatus,
  EnrollmentStatus,
  LearningMaterialKind,
  LicenseCategory,
  LicenseClass,
} from '../../../../../prisma/generated/client';

export class CreateResourceDto {
  @ApiProperty({ example: 'Waiting for class — road signs tip' })
  @IsString()
  @MinLength(2)
  @MaxLength(200)
  title: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(120)
  topic?: string;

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

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(2048)
  fileUrl?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  documentId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(2048)
  offlineFileUrl?: string;

  @ApiPropertyOptional({ default: true })
  @IsOptional()
  @IsBoolean()
  downloadable?: boolean;

  @ApiProperty({ enum: LearningMaterialKind })
  @IsEnum(LearningMaterialKind)
  materialKind: LearningMaterialKind;

  @ApiPropertyOptional({
    enum: EnrollmentStatus,
    default: EnrollmentStatus.REGISTERED,
  })
  @IsOptional()
  @IsEnum(EnrollmentStatus)
  availableFromStatus?: EnrollmentStatus;

  @ApiPropertyOptional({ enum: EnrollmentStatus, isArray: true })
  @IsOptional()
  @IsArray()
  @IsEnum(EnrollmentStatus, { each: true })
  audienceStatuses?: EnrollmentStatus[];

  @ApiPropertyOptional({ enum: ContentPublishStatus })
  @IsOptional()
  @IsEnum(ContentPublishStatus)
  status?: ContentPublishStatus;
}
