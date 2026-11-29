import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, MaxLength, MinLength } from 'class-validator';

export class CreateInvoiceDto {
  @ApiProperty({ example: 'ETB' })
  @IsString()
  @MinLength(3)
  @MaxLength(8)
  currencyCode!: string;

  @ApiPropertyOptional({ description: 'Domain entity type for traceability' })
  @IsOptional()
  @IsString()
  @MaxLength(128)
  relatedEntityType?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(128)
  relatedEntityId?: string;
}
