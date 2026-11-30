import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsEmail,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';

export class LoginAuthDto {
  @ApiProperty({ format: 'email', example: 'admin@top-ds-ims.local' })
  @IsEmail()
  email: string;

  @ApiProperty({ example: 'S3cur3P@ss!' })
  @IsString()
  @MinLength(1, { message: 'password must not be empty' })
  @MaxLength(256)
  password: string;

  @ApiPropertyOptional({
    description:
      'Optional Firebase Cloud Messaging token for push notifications',
    example: 'fcm-device-token-abc123',
  })
  @IsOptional()
  @IsString()
  @MaxLength(4096)
  fcmToken?: string;
}
