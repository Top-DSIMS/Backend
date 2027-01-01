import {
  IsDateString,
  IsEnum,
  IsNumber,
  IsOptional,
  IsString,
} from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { NationalExamResultStatus } from '../../../../prisma/generated/client';

export class UpdateSubmissionStudentDto {
  @ApiPropertyOptional({ enum: NationalExamResultStatus })
  @IsOptional()
  @IsEnum(NationalExamResultStatus)
  examResult?: NationalExamResultStatus;

  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber()
  examScore?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  examDate?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  notes?: string;
}
