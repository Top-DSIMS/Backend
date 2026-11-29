import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsNumber, IsOptional, IsString, Max, Min } from 'class-validator';

export class UpdatePreferencesDto {
  @ApiPropertyOptional({
    example: 'dark',
    description: 'UI theme: light | dark | system',
  })
  @IsOptional()
  @IsString()
  theme?: string;

  @ApiPropertyOptional({ example: 14, description: 'Font size in pixels' })
  @IsOptional()
  @IsNumber()
  @Min(10)
  @Max(24)
  fontSize?: number;

  @ApiPropertyOptional({
    example: 'en',
    description: 'ISO 639-1 language code',
  })
  @IsOptional()
  @IsString()
  language?: string;
}
