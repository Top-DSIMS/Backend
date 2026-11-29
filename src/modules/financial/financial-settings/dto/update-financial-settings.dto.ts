import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsInt,
  IsObject,
  IsOptional,
  Max,
  Min,
} from 'class-validator';

export class UpdateFinancialSettingsDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  walletEnabled?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  topUpEnabled?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  payoutEnabled?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  payoutRequiresApproval?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  walletAllowNegativeBalance?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  requireBankAccountVerification?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  taxInclusive?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(365)
  invoiceDefaultDueDays?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(100)
  maxPendingPayouts?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  payoutCooldownHours?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(50)
  webhookMaxRetries?: number;

  @ApiPropertyOptional({
    description: 'JSON map currency -> min amount string',
  })
  @IsOptional()
  @IsObject()
  minAmountsByCurrency?: Record<string, string>;

  @ApiPropertyOptional()
  @IsOptional()
  @IsObject()
  maxAmountsByCurrency?: Record<string, string>;

  @ApiPropertyOptional({ description: 'JSON map currency -> provider slug' })
  @IsOptional()
  @IsObject()
  defaultProviderByCurrency?: Record<string, string>;

  @ApiPropertyOptional()
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  rateLimitWindowMinutes?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  rateLimitMaxRequestsPerType?: number;
}
