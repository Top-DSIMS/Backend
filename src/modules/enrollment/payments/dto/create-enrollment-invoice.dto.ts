import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsOptional } from 'class-validator';

export class CreateEnrollmentInvoiceDto {
  @ApiPropertyOptional({
    description:
      'When true (registrar), mark the invoice as PAID immediately for cash/counter payment',
    default: false,
  })
  @IsOptional()
  @IsBoolean()
  markPaid?: boolean;
}
