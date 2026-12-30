import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsArray,
  IsEmail,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';
import {
  EnrollmentDocumentType,
  EnrollmentPaymentOption,
  LicenseCategory,
} from '../../../../../prisma/generated/client';

class WalkInDocumentDto {
  @ApiProperty({ enum: EnrollmentDocumentType })
  @IsEnum(EnrollmentDocumentType)
  documentType: EnrollmentDocumentType;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(2048)
  fileUrl?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  documentId?: string;
}

export class CreateWalkInEnrollmentDto {
  @ApiProperty({ example: 'Abebe Kebede' })
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  name: string;

  @ApiProperty({ format: 'email' })
  @IsEmail()
  email: string;

  @ApiPropertyOptional({
    description: 'Optional password; a temporary one is generated if omitted',
  })
  @IsOptional()
  @IsString()
  @MinLength(8)
  @MaxLength(256)
  password?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(32)
  phoneNumber?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(64)
  nationalId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(64)
  faydaId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(64)
  passportNumber?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(64)
  birthCertificateNumber?: string;

  @ApiProperty({
    description:
      'Highest completed grade. Auto requires Grade 4+; Hezeb Ande requires above Grade 10.',
  })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(12)
  highestGrade: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  dateOfBirth?: string;

  @ApiProperty()
  @IsUUID()
  packageId: string;

  @ApiProperty({ enum: LicenseCategory })
  @IsEnum(LicenseCategory)
  licenseCategory: LicenseCategory;

  @ApiProperty({ enum: EnrollmentPaymentOption })
  @IsEnum(EnrollmentPaymentOption)
  paymentOption: EnrollmentPaymentOption;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  branchId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(32)
  promoCode?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(32)
  referralCode?: string;

  @ApiPropertyOptional({ type: [WalkInDocumentDto] })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => WalkInDocumentDto)
  documents?: WalkInDocumentDto[];
}
