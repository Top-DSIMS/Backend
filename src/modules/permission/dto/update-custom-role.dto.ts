import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsOptional, IsString, ValidateIf } from 'class-validator';
import { CustomRoleScope } from '../../../../prisma/generated/client';

export class UpdateCustomRoleDto {
  @ApiPropertyOptional({ example: 'Senior Contractor' })
  @IsOptional()
  @IsString()
  name?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  description?: string;

  @ApiPropertyOptional({
    enum: CustomRoleScope,
    nullable: true,
    description: 'Scope: global | workspace | project. null = any scope.',
  })
  @IsOptional()
  @ValidateIf((_, v) => v != null)
  @IsEnum(CustomRoleScope, {
    message: 'scopeType must be global, workspace, or project',
  })
  scopeType?: CustomRoleScope | null;
}
