import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsOptional, IsString } from 'class-validator';

export enum UserStatus {
  ACTIVE = 'ACTIVE',
  INACTIVE = 'INACTIVE',
  SUSPENDED = 'SUSPENDED',
  PENDING = 'PENDING',
}

export enum UserAvailabilityStatus {
  ACTIVE = 'ACTIVE',
  BUSY = 'BUSY',
  AWAY = 'AWAY',
  DO_NOT_DISTURB = 'DO_NOT_DISTURB',
  OFFLINE = 'OFFLINE',
}

export class UpdateStatusDto {
  @ApiPropertyOptional({ enum: UserStatus })
  @IsOptional()
  @IsEnum(UserStatus)
  status?: UserStatus;

  @ApiPropertyOptional({ enum: UserAvailabilityStatus })
  @IsOptional()
  @IsEnum(UserAvailabilityStatus)
  availabilityStatus?: UserAvailabilityStatus;

  @ApiPropertyOptional({
    example: 'Back on Monday',
    description: 'Optional free-text availability note',
  })
  @IsOptional()
  @IsString()
  availabilityNote?: string;
}
