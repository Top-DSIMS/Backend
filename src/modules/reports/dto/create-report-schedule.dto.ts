import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsArray,
  IsBoolean,
  IsEnum,
  IsObject,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';
import type { Prisma } from '../../../../prisma/generated/client';
import {
  ReportScheduleFrequency,
  ReportType,
} from '../../../../prisma/generated/client';

export class CreateReportScheduleDto {
  @ApiProperty({ enum: ReportType })
  @IsEnum(ReportType)
  reportType: ReportType;

  @ApiPropertyOptional({ enum: ReportScheduleFrequency })
  @IsOptional()
  @IsEnum(ReportScheduleFrequency)
  frequency?: ReportScheduleFrequency;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(100)
  cronExpression?: string;

  @ApiPropertyOptional({ type: [String] })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  recipients?: string[];

  @ApiPropertyOptional()
  @IsOptional()
  @IsObject()
  filters?: Prisma.InputJsonObject;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}
