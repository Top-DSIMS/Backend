import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsDateString,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  Min,
} from 'class-validator';
import { IsUserId } from '../../../common/decorators/is-user-id.decorator';

export class GenerateWeeklyAllocationsDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  weekStart?: string;

  @ApiPropertyOptional({ default: 500 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  amountPerTrainee?: number;
}

export class CreateFuelAllocationDto {
  @ApiProperty()
  @IsUserId()
  trainerUserId: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  weekStart?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  traineeCount?: number;

  @ApiPropertyOptional({ default: 500 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  amountPerTrainee?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  notes?: string;
}

export class PayFuelAllocationDto {
  @ApiProperty({ description: 'Telebirr transaction reference' })
  @IsString()
  @MaxLength(80)
  telebirrReference: string;
}

export class CreateFuelTopUpDto {
  @ApiProperty()
  @Type(() => Number)
  @IsNumber()
  @Min(0.01)
  requestedAmount: number;

  @ApiProperty()
  @IsString()
  reason: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  vehicleId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  allocationId?: string;
}

export class ReviewFuelTopUpDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  reviewNote?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  telebirrReference?: string;
}

export class CreateFuelExpenseDto {
  @ApiProperty()
  @Type(() => Number)
  @IsNumber()
  @Min(0.01)
  amount: number;

  @ApiPropertyOptional()
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  liters?: number;

  @ApiProperty({ description: 'Vehicle that consumed the fuel' })
  @IsUUID()
  vehicleId: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  allocationId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  description?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  receiptUrl?: string;
}
