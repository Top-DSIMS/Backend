import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsDateString,
  IsEnum,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  MinLength,
} from 'class-validator';
import { IsUserId } from '../../../../common/decorators/is-user-id.decorator';

export enum RescheduleDecision {
  APPROVED = 'APPROVED',
  REJECTED = 'REJECTED',
}

export class CreateRescheduleRequestDto {
  @ApiProperty()
  @IsDateString()
  requestedStartAt!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  requestedEndAt?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUserId()
  requestedTrainerUserId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  requestedVehicleId?: string;

  @ApiProperty()
  @IsString()
  @MinLength(3)
  @MaxLength(1000)
  reason!: string;
}

export class DecideRescheduleRequestDto {
  @ApiProperty({ enum: RescheduleDecision })
  @IsEnum(RescheduleDecision)
  decision!: RescheduleDecision;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  reviewNotes?: string;
}

export class CancelSessionDto {
  @ApiProperty()
  @IsString()
  @MinLength(3)
  @MaxLength(1000)
  reason!: string;

  @ApiPropertyOptional({ default: false })
  @IsOptional()
  weatherRelated?: boolean;
}

export class ReplaceVehicleDto {
  @ApiProperty()
  @IsUUID()
  replacementVehicleId!: string;

  @ApiProperty()
  @IsString()
  @MinLength(3)
  @MaxLength(1000)
  reason!: string;
}
