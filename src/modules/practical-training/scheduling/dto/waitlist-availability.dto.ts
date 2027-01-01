import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsArray,
  IsDateString,
  IsEnum,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  ValidateNested,
} from 'class-validator';
import { IsUserId } from '../../../../common/decorators/is-user-id.decorator';
import { LicenseClass } from '../../../../../prisma/generated/client';
import { AvailabilitySlotDto } from '../../trainers/dto/trainer-availability.dto';

export class SetTraineeAvailabilityDto {
  @ApiProperty({ type: [AvailabilitySlotDto] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => AvailabilitySlotDto)
  windows!: AvailabilitySlotDto[];
}

export class CreateWaitlistEntryDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsUserId()
  traineeUserId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  slotId?: string;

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

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  preferredStartAt?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  preferredEndAt?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  notes?: string;
}

export class AssignWaitlistDto {
  @ApiProperty()
  @IsUserId()
  trainerUserId!: string;

  @ApiProperty()
  @IsUUID()
  vehicleId!: string;

  @ApiProperty()
  @IsUUID()
  yardId!: string;

  @ApiProperty()
  @IsDateString()
  startAt!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  endAt?: string;
}
