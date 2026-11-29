import { ApiProperty } from '@nestjs/swagger';

/**
 * Response for POST /announcements/:id/read (AnnouncementRead record).
 */
export class MarkAsReadResponseDto {
  @ApiProperty({ description: 'Announcement UUID' })
  announcementId: string;

  @ApiProperty({ description: 'User UUID' })
  userId: string;

  @ApiProperty({ description: 'ISO 8601 when read (created or updated)' })
  readAt: string;
}
