import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsOptional, IsString, MaxLength } from 'class-validator';

export class LockWalletDto {
  @ApiProperty({
    description: 'When true, locks the wallet for outgoing operations',
  })
  @IsBoolean()
  locked!: boolean;

  @ApiPropertyOptional({ example: 'Compliance hold' })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  reason?: string;
}
