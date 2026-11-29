import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, IsUrl } from 'class-validator';

export class UpdateUserDto {
  @ApiPropertyOptional({
    description: 'Updated display name',
    example: 'Kalab A.',
  })
  @IsOptional()
  @IsString()
  name?: string;

  @ApiPropertyOptional({ description: 'Updated first name', example: 'Kalab' })
  @IsOptional()
  @IsString()
  firstName?: string;

  @ApiPropertyOptional({ description: 'Updated last name', example: 'Amssalu' })
  @IsOptional()
  @IsString()
  lastName?: string;

  @ApiPropertyOptional({
    description: 'URL of the user avatar image',
    example: 'https://storage.example.com/avatars/kalab.jpg',
  })
  @IsOptional()
  @IsString()
  @IsUrl()
  avatar?: string;
}
