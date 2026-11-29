import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, MaxLength, MinLength } from 'class-validator';

export class CreatePayoutRequestDto {
  @ApiProperty({ description: 'Decimal amount string', example: '500.00' })
  @IsString()
  amount!: string;

  @ApiProperty({ example: 'ETB' })
  @IsString()
  @MinLength(3)
  @MaxLength(8)
  currencyCode!: string;

  @ApiPropertyOptional({
    description: 'Payout bank account referenceId (BNK-…)',
  })
  @IsOptional()
  @IsString()
  @MaxLength(64)
  bankAccountReferenceId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  reason?: string;
}
