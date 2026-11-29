import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsOptional, IsString, IsUUID } from 'class-validator';

export enum PolicyEffect {
  ALLOW = 'ALLOW',
  DENY = 'DENY',
}

export class CreatePolicyDto {
  @ApiProperty({
    description: 'Policy name',
    example: 'Allow project managers to edit tasks',
  })
  @IsString()
  name: string;

  @ApiPropertyOptional({
    description: 'Human-readable description of what this policy does',
    example:
      'Grants project managers full edit access to tasks within their projects.',
  })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiProperty({
    description: 'Whether this policy allows or denies the action',
    enum: PolicyEffect,
    example: PolicyEffect.ALLOW,
  })
  @IsEnum(PolicyEffect)
  effect: PolicyEffect;

  @ApiProperty({
    description: 'UUID of the workspace this policy applies to',
    example: 'a1b2c3d4-e5f6-7890-abcd-ef1234567890',
  })
  @IsString()
  @IsUUID()
  workspaceId: string;
}
