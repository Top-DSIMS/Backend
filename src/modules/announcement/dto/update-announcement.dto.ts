import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsOptional, IsString } from 'class-validator';
import { AnnouncementCategory } from './create-announcement.dto';

export class UpdateAnnouncementDto {
  @ApiPropertyOptional({
    description: 'Updated title',
    example: 'Updated: Q1 All-Hands',
  })
  @IsOptional()
  @IsString()
  title?: string;

  @ApiPropertyOptional({ description: 'Updated body content' })
  @IsOptional()
  @IsString()
  content?: string;

  @ApiPropertyOptional({
    description: 'Updated category',
    enum: AnnouncementCategory,
    example: AnnouncementCategory.HR,
  })
  @IsOptional()
  @IsEnum(AnnouncementCategory)
  category?: AnnouncementCategory;
}
