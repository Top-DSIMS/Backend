import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsOptional, IsString, IsUUID } from 'class-validator';

export class CreateFolderDto {
  @ApiProperty({ example: 'Q1 Reports' })
  @IsString()
  name: string;

  @ApiPropertyOptional({ example: 'All Q1 financial reports.' })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiProperty({
    example: 'Project',
    description: 'Entity type this folder belongs to',
  })
  @IsString()
  entityType: string;

  @ApiProperty({
    example: 'a1b2c3d4-...',
    description: 'Entity ID this folder belongs to',
  })
  @IsString()
  entityId: string;

  @ApiPropertyOptional({ description: 'UUID of parent folder (null = root)' })
  @IsOptional()
  @Transform(({ value }) =>
    value === '' || value === null ? undefined : value,
  )
  @IsUUID()
  parentId?: string;
}
