import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsEnum,
  IsOptional,
  IsString,
  MaxLength,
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
}
