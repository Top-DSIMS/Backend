import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsEnum,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
} from 'class-validator';
import { EnrollmentDocumentType } from '../../../../../prisma/generated/client';

export class CreateEnrollmentDocumentDto {
  @ApiProperty({ enum: EnrollmentDocumentType })
  @IsEnum(EnrollmentDocumentType)
  documentType: EnrollmentDocumentType;

  @ApiPropertyOptional({
    description: 'Platform Document.id if already uploaded',
  })
  @IsOptional()
  @IsUUID()
  documentId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(2048)
  fileUrl?: string;
}
