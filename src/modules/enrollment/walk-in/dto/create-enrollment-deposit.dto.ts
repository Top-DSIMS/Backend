import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsOptional, IsString } from 'class-validator';

export class CreateEnrollmentDepositDto {
  @ApiPropertyOptional({
    description:
      'Override deposit amount; defaults to 40% of package basePrice',
  })
  @IsOptional()
  @IsString()
  amount?: string;

  @ApiPropertyOptional({
    description:
      'When true (registrar), mark the invoice as PAID immediately for cash/counter payment',
    default: false,
  })
  @IsOptional()
  @IsBoolean()
  markPaid?: boolean;
}
