import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsArray,
  IsBoolean,
  IsDateString,
  IsEnum,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import {
  LicenseCategory,
  PromoDiscountType,
} from '../../../../../prisma/generated/client';

export class CreatePromoCodeDto {
  @ApiProperty({ example: 'TOPAUTO10' })
  @IsString()
  @MinLength(3)
  @MaxLength(32)
  code: string;

  @ApiProperty({ enum: PromoDiscountType })
  @IsEnum(PromoDiscountType)
  discountType: PromoDiscountType;

  @ApiProperty({ example: 10 })
  @IsNumber()
  @Min(0)
  discountValue: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsInt()
  @Min(1)
  maxUses?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  validFrom?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  validUntil?: string;

  @ApiPropertyOptional({ enum: LicenseCategory, isArray: true })
  @IsOptional()
  @IsArray()
  @IsEnum(LicenseCategory, { each: true })
  eligibleCategories?: LicenseCategory[];

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}
