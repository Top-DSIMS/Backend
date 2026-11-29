import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsBoolean,
  IsEnum,
  IsOptional,
  IsString,
  Matches,
} from 'class-validator';
import { CustomRoleScope } from '../../../../prisma/generated/client';

export class CreateCustomRoleDto {
  @ApiProperty({
    example: 'custom:contractor',
    description: 'Unique slug (use "custom:" prefix)',
  })
  @IsString()
  @Matches(/^custom:/, { message: 'Slug must start with "custom:"' })
  slug: string;

  @ApiProperty({ example: 'Contractor' })
  @IsString()
  name: string;

  @ApiPropertyOptional({ example: 'External contractor with limited access.' })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiPropertyOptional({ default: false })
  @IsOptional()
  @IsBoolean()
  isSystem?: boolean;

  @ApiPropertyOptional({
    enum: CustomRoleScope,
    description: 'Scope: global | workspace | project. Omit for any scope.',
  })
  @IsOptional()
  @IsEnum(CustomRoleScope)
  scopeType?: CustomRoleScope | null;
}
