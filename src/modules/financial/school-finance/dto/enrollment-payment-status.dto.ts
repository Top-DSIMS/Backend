import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsEnum,
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { EnrollmentStatus } from '../../../../../prisma/generated/client';

export class RecordEnrollmentPaymentDto {
  @ApiProperty({ description: 'Amount received, up to the invoice balance' })
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0.01)
  amount: number;

  @ApiProperty({ enum: ['CASH', 'MOBILE_MONEY', 'BANK_TRANSFER'] })
  @IsIn(['CASH', 'MOBILE_MONEY', 'BANK_TRANSFER'])
  method: 'CASH' | 'MOBILE_MONEY' | 'BANK_TRANSFER';

  @ApiPropertyOptional({
    description: 'Bank or mobile money reference; required unless CASH',
  })
  @IsOptional()
  @IsString()
  @MaxLength(80)
  externalRef?: string;
}

export class ListEnrollmentPaymentsQueryDto {
  @ApiPropertyOptional({ default: 20, maximum: 100 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number = 20;

  @ApiPropertyOptional({ default: 0 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  offset?: number = 0;

  @ApiPropertyOptional({ enum: EnrollmentStatus })
  @IsOptional()
  @IsEnum(EnrollmentStatus)
  status?: EnrollmentStatus;
}
