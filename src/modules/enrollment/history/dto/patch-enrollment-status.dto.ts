import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsOptional, IsString, MaxLength } from 'class-validator';
import { EnrollmentStatus } from '../../../../../prisma/generated/client';

export class PatchEnrollmentStatusDto {
  @ApiProperty({
    enum: [
      EnrollmentStatus.IN_TRAINING,
      EnrollmentStatus.TRAINING_COMPLETED,
      EnrollmentStatus.ELIGIBLE_FOR_NATIONAL_EXAM,
      EnrollmentStatus.CANCELLED,
    ],
  })
  @IsEnum(EnrollmentStatus)
  status: EnrollmentStatus;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(500)
  reason?: string;
}
