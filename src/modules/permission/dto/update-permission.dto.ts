import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsOptional, IsString } from 'class-validator';
import { PolicyEffect } from './create-permission.dto';

export class UpdatePolicyDto {
  @ApiPropertyOptional({ description: 'Updated policy name' })
  @IsOptional()
  @IsString()
  name?: string;

  @ApiPropertyOptional({ description: 'Updated description' })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiPropertyOptional({
    description: 'Updated policy effect',
    enum: PolicyEffect,
    example: PolicyEffect.DENY,
  })
  @IsOptional()
  @IsEnum(PolicyEffect)
  effect?: PolicyEffect;
}
