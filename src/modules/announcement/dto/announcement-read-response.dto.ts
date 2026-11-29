import { ApiProperty } from '@nestjs/swagger';

export class UserSummaryDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  name: string;

  @ApiProperty()
  firstName: string;

  @ApiProperty()
  lastName: string;

  @ApiProperty({ required: false })
  avatar?: string;

  @ApiProperty()
  email: string;
}

/**
 * One read record as returned by GET /announcements/:id/reads.
 */
export class AnnouncementReadResponseDto {
  @ApiProperty({ description: 'User who read the announcement' })
  userId: string;

  @ApiProperty({ description: 'ISO 8601 when the user read it' })
  readAt: string;

  @ApiProperty({ type: UserSummaryDto })
  user: UserSummaryDto;
}
