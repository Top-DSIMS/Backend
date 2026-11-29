import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsDateString,
  IsEnum,
  IsInt,
  IsObject,
  IsOptional,
  IsString,
} from 'class-validator';
import {
  FeeRuleAppliesTo,
  FeeRuleType,
} from '../../../../../prisma/generated/client';

export class CreateFeeRuleDto {
  @ApiProperty()
  @IsString()
  name!: string;

  @ApiProperty()
  @IsString()
  slug!: string;

  @ApiProperty({ enum: FeeRuleType })
  @IsEnum(FeeRuleType)
  feeType!: FeeRuleType;

  @ApiProperty({ enum: FeeRuleAppliesTo })
  @IsEnum(FeeRuleAppliesTo)
  appliesTo!: FeeRuleAppliesTo;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  entityType?: string;

  @ApiPropertyOptional({ description: 'ISO 4217 or omit for all' })
  @IsOptional()
  @IsString()
  currencyCode?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  percentage?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  fixedAmount?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsObject()
  tiers?: object;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  stackable?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  priority?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  effectiveFrom?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  effectiveUntil?: string | null;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}
