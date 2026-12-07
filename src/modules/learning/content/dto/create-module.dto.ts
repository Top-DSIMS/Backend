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
import { ContentPublishStatus } from '../../../../../prisma/generated/client';

/** Staff may set DRAFT or PUBLISHED; ARCHIVED is reserved for future lifecycle work. */
const EDITABLE_MODULE_STATUSES = [
  ContentPublishStatus.DRAFT,
  ContentPublishStatus.PUBLISHED,
];

export class CreateModuleDto {
  @ApiProperty()
  @IsString()
  @MinLength(2)
  @MaxLength(200)
  title: string;

  @ApiPropertyOptional({
    description: 'Position within the course; appended when omitted',
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  sortOrder?: number;

  @ApiPropertyOptional({
    enum: EDITABLE_MODULE_STATUSES,
    default: ContentPublishStatus.DRAFT,
  })
  @IsOptional()
  @IsEnum(ContentPublishStatus)
  status?: ContentPublishStatus;

  @ApiPropertyOptional({
    description: 'Optional default language inherited by lessons',
  })
  @IsOptional()
  @IsString()
  @MaxLength(16)
  language?: string;
}
