import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsDateString,
  IsEnum,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import { IsUserId } from '../../../../common/decorators/is-user-id.decorator';
import { PracticalAttendanceStatus } from '../../../../../prisma/generated/client';

export class TrainerVerifyAttendanceDto {
  @ApiPropertyOptional()
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(-90)
  @Max(90)
  latitude?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(-180)
  @Max(180)
  longitude?: number;

  @ApiPropertyOptional({ default: false })
  @IsOptional()
  @IsBoolean()
  permissionDenied?: boolean;

  @ApiPropertyOptional({
    default: false,
    description: 'Set true to mark the student absent if they did not show up',
  })
  @IsOptional()
  @IsBoolean()
  markAbsent?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  remarks?: string;
}

export class EarlyTerminationDto {
  @ApiProperty({ description: 'Required reason for ending session early' })
  @IsString()
  @MinLength(3)
  @MaxLength(1000)
  reason!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(-90)
  @Max(90)
  latitude?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(-180)
  @Max(180)
  longitude?: number;

  @ApiPropertyOptional({ default: false })
  @IsOptional()
  @IsBoolean()
  permissionDenied?: boolean;
}

export class CreateAttendanceCorrectionDto {
  @ApiProperty()
  @IsString()
  @MinLength(3)
  @MaxLength(1000)
  reason!: string;

  @ApiPropertyOptional({ enum: PracticalAttendanceStatus })
  @IsOptional()
  @IsEnum(PracticalAttendanceStatus)
  requestedStatus?: PracticalAttendanceStatus;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  requestedCheckInAt?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  requestedCheckOutAt?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  requestedRemarks?: string;
}

export enum CorrectionDecision {
  APPROVED = 'APPROVED',
  REJECTED = 'REJECTED',
}

export class DecideAttendanceCorrectionDto {
  @ApiProperty({ enum: CorrectionDecision })
  @IsEnum(CorrectionDecision)
  decision!: CorrectionDecision;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  reviewNotes?: string;
}

export class ListAttendanceQueryDto {
  @ApiPropertyOptional({ default: 20, maximum: 100 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number = 20;

  @ApiPropertyOptional({ default: 0 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  offset?: number = 0;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUserId()
  traineeUserId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUserId()
  trainerUserId?: string;

  @ApiPropertyOptional({ enum: PracticalAttendanceStatus })
  @IsOptional()
  @IsEnum(PracticalAttendanceStatus)
  status?: PracticalAttendanceStatus;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  from?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  to?: string;
}
