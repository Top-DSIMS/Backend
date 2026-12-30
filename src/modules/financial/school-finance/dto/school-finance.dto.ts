import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsIn,
  IsNumber,
  IsOptional,
  IsString,
  MaxLength,
  Min,
} from 'class-validator';

export class RecordManualPaymentDto {
  @ApiProperty()
  @IsString()
  invoiceReferenceId: string;

  @ApiProperty()
  @Type(() => Number)
  @IsNumber()
  @Min(0.01)
  amount: number;

  @ApiProperty({ enum: ['CASH', 'MOBILE_MONEY', 'BANK_TRANSFER'] })
  @IsIn(['CASH', 'MOBILE_MONEY', 'BANK_TRANSFER'])
  method: 'CASH' | 'MOBILE_MONEY' | 'BANK_TRANSFER';

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(80)
  externalRef?: string;
}

export class CreateRefundDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  invoiceReferenceId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  transactionReferenceId?: string;

  @ApiProperty()
  @Type(() => Number)
  @IsNumber()
  @Min(0.01)
  amount: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  reason?: string;
}
