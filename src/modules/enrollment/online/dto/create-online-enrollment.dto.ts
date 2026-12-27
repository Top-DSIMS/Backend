import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsEnum,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
} from 'class-validator';
import {
  EnrollmentPaymentOption,
  LicenseCategory,
} from '../../../../../prisma/generated/client';

export class CreateOnlineEnrollmentDto {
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
}
