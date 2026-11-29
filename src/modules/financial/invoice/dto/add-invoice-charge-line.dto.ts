import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { ChargeItemType } from '../../../../../prisma/generated/client';
import {
  IsEnum,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';

export class AddInvoiceChargeLineDto {
  @ApiProperty()
  @IsString()
  @MinLength(1)
  @MaxLength(500)
  description!: string;

  @ApiProperty({ description: 'Decimal quantity string', example: '1' })
  @IsString()
  quantity!: string;

  @ApiProperty({ description: 'Decimal unit amount string', example: '99.99' })
  @IsString()
  unitAmount!: string;

  @ApiPropertyOptional({ enum: ChargeItemType })
  @IsOptional()
  @IsEnum(ChargeItemType)
  type?: ChargeItemType;
}
