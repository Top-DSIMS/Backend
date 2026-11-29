import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, MaxLength, MinLength } from 'class-validator';

export class ChapaVerifyOtpDto {
  @ApiPropertyOptional({ description: 'Chapa transfer reference' })
  @IsOptional()
  @IsString()
  @MaxLength(128)
  transfer_reference?: string;

  @ApiPropertyOptional({
    description: 'Alternate field name used by some clients',
  })
  @IsOptional()
  @IsString()
  @MaxLength(128)
  trx_ref?: string;

  @ApiProperty({ example: '123456' })
  @IsString()
  @MinLength(4)
  @MaxLength(32)
  otp!: string;
}
