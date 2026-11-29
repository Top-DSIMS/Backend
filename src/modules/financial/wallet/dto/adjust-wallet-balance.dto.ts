import { ApiProperty } from '@nestjs/swagger';
import { IsString, MaxLength, MinLength } from 'class-validator';

export class AdjustWalletBalanceDto {
  @ApiProperty({ example: 'ETB', description: 'ISO currency code' })
  @IsString()
  @MinLength(3)
  @MaxLength(8)
  currencyCode!: string;

  @ApiProperty({
    description: 'Signed decimal string (positive credits available balance)',
    example: '100.0000',
  })
  @IsString()
  delta!: string;

  @ApiProperty({ example: 'Manual correction for ticket #123' })
  @IsString()
  @MaxLength(2000)
  description!: string;
}
