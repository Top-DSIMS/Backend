import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsEnum, IsInt, IsOptional, IsUUID, Max, Min } from 'class-validator';
import { ExamAttemptStatus } from '../../../../../prisma/generated/client';

export class ListExamAttemptsQueryDto {
  @ApiPropertyOptional({ description: 'Filter by exam UUID' })
  @IsOptional()
  @IsUUID()
  examId?: string;

  @ApiPropertyOptional({ description: 'Filter by course UUID' })
  @IsOptional()
  @IsUUID()
  courseId?: string;

  @ApiPropertyOptional({ enum: ExamAttemptStatus })
  @IsOptional()
  @IsEnum(ExamAttemptStatus)
  status?: ExamAttemptStatus;

  @ApiPropertyOptional({ default: 20, maximum: 100 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;

  @ApiPropertyOptional({ default: 0 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  offset?: number;
}

export class ListAllExamAttemptsQueryDto extends ListExamAttemptsQueryDto {
  @ApiPropertyOptional({ description: 'Filter by trainee profile UUID' })
  @IsOptional()
  @IsUUID()
  traineeProfileId?: string;
}
