import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  ArrayMinSize,
  IsArray,
  IsEnum,
  IsOptional,
  IsString,
  IsUUID,
} from 'class-validator';
import { NotificationChannel } from '../notification-dispatcher.service';

export class BulkNotificationDto {
  @ApiProperty({
    description:
      'Recipient user ids: UUIDs, referenceIds, or Better Auth user ids',
    type: [String],
    example: ['uuid-1', 'uuid-2'],
  })
  @IsArray()
  @ArrayMinSize(1)
  @IsString({ each: true })
  recipientIds: string[];

  @ApiProperty({
    description: 'Notification title',
    example: 'System Maintenance',
  })
  @IsString()
  title: string;

  @ApiProperty({
    description: 'Plain-text notification body (used for SMS and in-app)',
    example: 'The system will be down for maintenance on Sunday at 2 AM.',
  })
  @IsString()
  content: string;

  @ApiPropertyOptional({
    description:
      'HTML body for email channel (falls back to content if omitted)',
    example:
      '<p>The system will be down for <b>maintenance</b> on Sunday at 2 AM.</p>',
  })
  @IsOptional()
  @IsString()
  html?: string;

  @ApiProperty({
    description: 'Entity type for the notification (e.g. SYSTEM, PROJECT)',
    example: 'SYSTEM',
  })
  @IsString()
  entityType: string;

  @ApiProperty({
    description: 'UUID of the related entity',
    example: 'a1b2c3d4-e5f6-7890-abcd-ef1234567890',
  })
  @IsUUID()
  entityId: string;

  @ApiProperty({
    description: 'Delivery channels to use',
    enum: NotificationChannel,
    isArray: true,
    example: [NotificationChannel.IN_APP, NotificationChannel.EMAIL],
  })
  @IsArray()
  @ArrayMinSize(1)
  @IsEnum(NotificationChannel, { each: true })
  channels: NotificationChannel[];
}
