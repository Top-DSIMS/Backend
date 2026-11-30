import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsBoolean,
  IsEmail,
  IsEnum,
  IsOptional,
  IsString,
  MinLength,
} from 'class-validator';
import { SystemRole } from './admin-update-role.dto';

export class AdminCreateUserDto {
  @ApiProperty({ description: 'Full display name', example: 'Kalab Amssalu' })
  @IsString()
  name: string;

  @ApiProperty({
    description: 'Unique email address',
    example: 'admin@top-ds-ims.local',
  })
  @IsEmail()
  email: string;

  @ApiProperty({
    description: 'Password (min 8 characters)',
    example: 'S3cur3P@ss!',
  })
  @IsString()
  @MinLength(8)
  password: string;

  @ApiPropertyOptional({
    description: 'System role to assign',
    enum: SystemRole,
    default: SystemRole.USER,
  })
  @IsOptional()
  @IsEnum(SystemRole)
  role?: SystemRole;

  @ApiPropertyOptional({
    description:
      'Immediately mark the email as verified (skips verification email)',
    default: false,
  })
  @IsOptional()
  @IsBoolean()
  verifyEmail?: boolean;
}
