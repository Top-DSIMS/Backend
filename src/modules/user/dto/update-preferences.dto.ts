import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  Max,
  Min,
} from 'class-validator';

export class UpdatePreferencesDto {
  @ApiPropertyOptional({
    example: 'dark',
    description: 'UI theme: light | dark | system',
  })
  @IsOptional()
  @IsIn(['light', 'dark', 'system'])
  theme?: string;

  @ApiPropertyOptional({ example: 14, description: 'Font size in pixels' })
  @IsOptional()
  @IsInt()
  @Min(10)
  @Max(24)
  fontSize?: number;

  @ApiPropertyOptional({
    example: 'en',
    description: 'ISO 639-1 language code',
  })
  @IsOptional()
  @IsString()
  @Matches(/^[a-z]{2,3}(-[A-Za-z0-9]{2,8})?$/, {
    message: 'language must be a language code such as en or am',
  })
  language?: string;
}
