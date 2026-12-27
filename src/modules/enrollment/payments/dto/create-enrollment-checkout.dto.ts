import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, MaxLength } from 'class-validator';

export class CreateEnrollmentCheckoutDto {
  @ApiPropertyOptional({
    description: 'Return URL after hosted Chapa/Stripe checkout',
  })
  @IsOptional()
  @IsString()
  @MaxLength(2048)
  returnUrl?: string;
}
