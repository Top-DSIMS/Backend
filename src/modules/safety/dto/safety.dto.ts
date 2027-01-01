import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsDateString,
  IsEnum,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  Min,
} from 'class-validator';
import { IsUserId } from '../../../common/decorators/is-user-id.decorator';
import {
  AccidentReportStatus,
  AccidentSeverity,
  FaultParty,
} from '../../../../prisma/generated/client';

export class CreateAccidentReportDto {
  @ApiProperty()
  @IsUUID()
  vehicleId: string;

  @ApiProperty()
  @IsUserId()
  traineeUserId: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  sessionId?: string;

  @ApiProperty({ enum: AccidentSeverity })
  @IsEnum(AccidentSeverity)
  severity: AccidentSeverity;

  @ApiPropertyOptional()
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(-90)
  @Max(90)
  gpsLat?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(-180)
  @Max(180)
  gpsLng?: number;

  @ApiProperty()
  @IsString()
  description: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  damageInfo?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  actionsTaken?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  injury?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  occurredAt?: string;

  @ApiProperty({ type: [String], description: 'Accident photo URLs' })
  @IsArray()
  @ArrayMinSize(1)
  @IsString({ each: true })
  photoUrls: string[];

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  policeRef?: string;
}

export class UpdateAccidentReportDto {
  @ApiPropertyOptional({ enum: AccidentReportStatus })
  @IsOptional()
  @IsEnum(AccidentReportStatus)
  status?: AccidentReportStatus;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  damageInfo?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  actionsTaken?: string;

  @ApiPropertyOptional({ enum: FaultParty })
  @IsOptional()
  @IsEnum(FaultParty)
  faultParty?: FaultParty;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  insuranceClaimRef?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  countsTowardFlag?: boolean;
}

export class ClearAccidentVehicleDto {
  @ApiProperty()
  @IsString()
  inspectionNotes: string;
}
