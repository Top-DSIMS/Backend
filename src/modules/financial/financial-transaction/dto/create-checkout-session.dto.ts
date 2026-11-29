import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, MaxLength, MinLength } from 'class-validator';

export class CreateCheckoutSessionDto {
  @ApiProperty({ description: 'Invoice business referenceId (INV-…)' })
  @IsString()
  @MinLength(4)
  @MaxLength(64)
  invoiceReferenceId!: string;

  @ApiPropertyOptional({
    description: 'Return URL after hosted checkout',
    example: 'https://app.example.com/invoices',
  })
  @IsOptional()
  @IsString()
  @MaxLength(2048)
  returnUrl?: string;
}
