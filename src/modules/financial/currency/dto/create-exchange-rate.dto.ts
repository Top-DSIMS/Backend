import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsDateString,
  IsNumberString,
  IsOptional,
  IsString,
  Length,
} from 'class-validator';

export class CreateExchangeRateDto {
  @ApiProperty()
  @IsString()
  @Length(3, 3)
  fromCode!: string;

  @ApiProperty()
  @IsString()
  @Length(3, 3)
  toCode!: string;

  @ApiProperty({ description: 'Decimal rate as string' })
  @IsNumberString()
  rate!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  source?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  validFrom?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  validUntil?: string | null;
}
