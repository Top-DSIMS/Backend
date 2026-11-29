import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, MaxLength, MinLength } from 'class-validator';

export class CreateTopUpChapaDto {
  @ApiProperty({ description: 'Decimal amount string', example: '100.00' })
  @IsString()
  amount!: string;

  @ApiProperty({ example: 'ETB' })
  @IsString()
  @MinLength(3)
  @MaxLength(8)
  currencyCode!: string;

  @ApiPropertyOptional({
    description: 'Return URL after checkout (Chapa)',
    example: 'https://app.example.com/wallet',
  })
  @IsOptional()
  @IsString()
  @MaxLength(2048)
  returnUrl?: string;
}
