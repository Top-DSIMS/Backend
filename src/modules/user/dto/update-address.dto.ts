import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString } from 'class-validator';

export class UpdateAddressDto {
  @ApiProperty({ example: '123 Main St' })
  @IsString()
  street: string;

  @ApiPropertyOptional({ example: 'Addis Ababa' })
  @IsOptional()
  @IsString()
  city?: string;

  @ApiPropertyOptional({ example: 'Addis Ababa' })
  @IsOptional()
  @IsString()
  state?: string;

  @ApiProperty({ example: 'ET' })
  @IsString()
  country: string;

  @ApiPropertyOptional({ example: '1000' })
  @IsOptional()
  @IsString()
  postalCode?: string;
}
