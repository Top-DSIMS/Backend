import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsEmail,
  IsEnum,
  IsOptional,
  IsString,
  MinLength,
} from 'class-validator';

export enum CreateUserRole {
  MEMBER = 'MEMBER',
  ADMIN = 'ADMIN',
}

export class CreateUserDto {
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
    minLength: 8,
    example: 'S3cur3P@ss!',
  })
  @IsString()
  @MinLength(8)
  password: string;

  @ApiPropertyOptional({ description: 'First name', example: 'Kalab' })
  @IsOptional()
  @IsString()
  firstName?: string;

  @ApiPropertyOptional({ description: 'Last name', example: 'Amssalu' })
  @IsOptional()
  @IsString()
  lastName?: string;

  @ApiPropertyOptional({
    description: 'Initial role for the user',
    enum: CreateUserRole,
    default: CreateUserRole.MEMBER,
    example: CreateUserRole.MEMBER,
  })
  @IsOptional()
  @IsEnum(CreateUserRole)
  role?: CreateUserRole;
}
