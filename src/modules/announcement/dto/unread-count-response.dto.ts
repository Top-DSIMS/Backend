import { ApiProperty } from '@nestjs/swagger';

/**
 * Response for GET /announcements/unread-count.
 */
export class UnreadCountResponseDto {
  @ApiProperty({
    description:
      'Number of announcements the current user has not read (global feed)',
    example: 3,
  })
  count: number;
}
