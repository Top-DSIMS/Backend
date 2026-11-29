import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, MaxLength } from 'class-validator';

export class RejectPayoutDto {
  @ApiPropertyOptional({
    description: 'Admin notes shown on the payout record',
  })
  @IsOptional()
  @IsString()
  @MaxLength(5000)
  notes?: string;
}
