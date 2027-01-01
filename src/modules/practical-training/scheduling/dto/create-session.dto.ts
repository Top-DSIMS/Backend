import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsDateString,
  IsEnum,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
} from 'class-validator';
import { IsUserId } from '../../../../common/decorators/is-user-id.decorator';
import { LicenseClass } from '../../../../../prisma/generated/client';

export class CreateTrainingSessionDto {
  @ApiProperty()
  @IsUserId()
  traineeUserId!: string;

  @ApiProperty()
  @IsUserId()
  trainerUserId!: string;

  @ApiProperty()
  @IsUUID()
  vehicleId!: string;

  @ApiProperty()
  @IsUUID()
  yardId!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  branchId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  enrollmentId?: string;

  @ApiPropertyOptional({ enum: LicenseClass })
  @IsOptional()
  @IsEnum(LicenseClass)
  licenseClass?: LicenseClass;

  @ApiProperty({ description: 'ISO 8601 start timestamp' })
  @IsDateString()
  startAt!: string;

  @ApiPropertyOptional({
    description: 'ISO 8601 end timestamp; defaults to startAt + 60 minutes',
  })
  @IsOptional()
  @IsDateString()
  endAt?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  notes?: string;
}

export class UpdateTrainingSessionDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsUserId()
  trainerUserId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  vehicleId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  yardId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  startAt?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  endAt?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(500)
  reason?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  notes?: string;
}
