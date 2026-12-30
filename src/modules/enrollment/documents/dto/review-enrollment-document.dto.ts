import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  ValidateIf,
} from 'class-validator';
import { DocumentVerificationStatus } from '../../../../../prisma/generated/client';

export class ReviewEnrollmentDocumentDto {
  @ApiProperty({
    enum: [
      DocumentVerificationStatus.APPROVED,
      DocumentVerificationStatus.REJECTED,
    ],
  })
  @IsEnum(DocumentVerificationStatus)
  status: DocumentVerificationStatus;

  @ApiPropertyOptional({ description: 'Required when rejecting' })
  @ValidateIf(
    (o: ReviewEnrollmentDocumentDto) =>
      o.status === DocumentVerificationStatus.REJECTED,
  )
  @IsString()
  @MaxLength(2000)
  rejectReason?: string;

  @ApiPropertyOptional({
    description:
      'Verified highest completed grade. Required when approving an education certificate.',
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(20)
  highestGrade?: number;
}
