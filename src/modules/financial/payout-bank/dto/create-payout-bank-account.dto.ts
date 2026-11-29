import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, MaxLength, MinLength } from 'class-validator';

export class CreatePayoutBankAccountDto {
  @ApiProperty({ example: '1000123456789' })
  @IsString()
  @MinLength(4)
  @MaxLength(64)
  accountNumber!: string;

  @ApiProperty({ example: 'Jane Doe' })
  @IsString()
  @MinLength(2)
  @MaxLength(200)
  accountHolderName!: string;

  @ApiPropertyOptional({ description: 'Chapa bank code from banks list' })
  @IsOptional()
  @IsString()
  @MaxLength(32)
  providerBankCode?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(200)
  bankName?: string;
}
