import { ApiProperty } from '@nestjs/swagger';
import { IsEnum, IsString } from 'class-validator';

export enum AnnouncementCategory {
  GENERAL = 'GENERAL',
  HR = 'HR',
  POLICY = 'POLICY',
  IT_ALERT = 'IT_ALERT',
}

export class CreateAnnouncementDto {
  @ApiProperty({
    description: 'Announcement title',
    example: 'Q1 All-Hands Meeting',
  })
  @IsString()
  title: string;

  @ApiProperty({
    description: 'Full announcement body',
    example: 'Please join us for the Q1 all-hands on March 15th at 10:00 AM.',
  })
  @IsString()
  content: string;

  @ApiProperty({
    description: 'Announcement category',
    enum: AnnouncementCategory,
    example: AnnouncementCategory.GENERAL,
  })
  @IsEnum(AnnouncementCategory)
  category: AnnouncementCategory;
}
