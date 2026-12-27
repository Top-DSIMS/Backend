import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import { ContentPublishStatus } from '../../../../../prisma/generated/client';

export class CreateLessonDto {
  @ApiProperty()
  @IsString()
  @MinLength(2)
  @MaxLength(200)
  title: string;

  @ApiPropertyOptional({
    description:
      'Free-form content type (text, video, pdf, quiz, diagram, flashcard, ...)',
    default: 'text',
  })
  @IsOptional()
  @IsString()
  @MaxLength(32)
  contentType?: string;

  @ApiPropertyOptional({
    description: 'Learning material body for text-based lessons',
  })
  @IsOptional()
  @IsString()
  @MaxLength(200_000)
  body?: string;

  @ApiPropertyOptional({
    description: 'Media asset URL for future video/PDF lessons',
  })
  @IsOptional()
  @IsString()
  @MaxLength(2048)
  contentUrl?: string;

  @ApiPropertyOptional({ default: 'en' })
  @IsOptional()
  @IsString()
  @MaxLength(16)
  language?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  durationMin?: number;

  @ApiPropertyOptional({
    description: 'Position within the module; appended when omitted',
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  sortOrder?: number;

  @ApiPropertyOptional({
    description:
      'Defaults to the parent module status so published modules are learnable immediately',
    enum: ContentPublishStatus,
  })
  @IsOptional()
  @IsEnum(ContentPublishStatus)
  status?: ContentPublishStatus;

  @ApiPropertyOptional({ default: false })
  @IsOptional()
  @IsBoolean()
  downloadable?: boolean;

  @ApiPropertyOptional({
    description: 'Direct offline download URL for PDF/media assets',
  })
  @IsOptional()
  @IsString()
  @MaxLength(2048)
  offlineFileUrl?: string;
}
