import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsNumber,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

export class CreateReferralDto {
  @ApiPropertyOptional({ example: 'ABEBETOP' })
  @IsOptional()
  @IsString()
  @MinLength(4)
  @MaxLength(32)
  code?: string;

  @ApiPropertyOptional({ example: 5 })
  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(100)
  discountPercent?: number;
}
