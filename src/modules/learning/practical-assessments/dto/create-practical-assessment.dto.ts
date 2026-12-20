import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, IsUUID, Max, Min } from 'class-validator';

export class CreatePracticalAssessmentDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  sessionId: string;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  traineeProfileId: string;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  checklistId: string;

  @ApiPropertyOptional({
    description:
      'Optional override for pass threshold percentage (defaults to checklist passThreshold)',
    minimum: 1,
    maximum: 100,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  passThreshold?: number;
}
