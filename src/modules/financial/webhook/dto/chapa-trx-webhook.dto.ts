import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, MaxLength } from 'class-validator';

/** Body shape Chapa sends for payment webhooks (also used for POST /chapa alias). */
export class ChapaTrxWebhookDto {
  @ApiPropertyOptional({
    description: 'Chapa transaction reference (often matches your tx_ref)',
    example: 'TOP-VID-1234',
  })
  @IsOptional()
  @IsString()
  @MaxLength(128)
  trx_ref?: string;
}
