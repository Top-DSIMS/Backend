import { ApiProperty } from '@nestjs/swagger';
import { AnnouncementCategory } from './create-announcement.dto';
import { AnnouncementReadResponseDto } from './announcement-read-response.dto';

/**
 * Single announcement as returned by GET /announcements/:id and list items.
 */
export class AnnouncementResponseDto {
  @ApiProperty({
    description: 'UUID',
    example: 'a1b2c3d4-e5f6-7890-abcd-ef1234567890',
  })
  id: string;

  @ApiProperty({
    description: 'Human-readable reference',
    example: 'VID-ANN-3459',
  })
  referenceId: string;

  @ApiProperty({ description: 'Title', example: 'Q1 All-Hands Meeting' })
  title: string;

  @ApiProperty({ description: 'Full body content' })
  content: string;

  @ApiProperty({
    enum: AnnouncementCategory,
    example: AnnouncementCategory.GENERAL,
  })
  category: AnnouncementCategory;

  @ApiProperty({ description: 'Publisher user UUID' })
  publisherId: string;

  @ApiProperty({ description: 'ISO 8601 created at' })
  createdAt: string;

  @ApiProperty({ description: 'ISO 8601 updated at' })
  updatedAt: string;

  @ApiProperty({ type: [AnnouncementReadResponseDto], required: false })
  reads?: AnnouncementReadResponseDto[];
}
