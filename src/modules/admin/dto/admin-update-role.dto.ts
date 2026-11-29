import { ApiProperty } from '@nestjs/swagger';
import { IsEnum } from 'class-validator';

export enum SystemRole {
  USER = 'USER',
  ADMIN = 'ADMIN',
  SUPER_ADMIN = 'SUPER_ADMIN',
}

export class AdminUpdateRoleDto {
  @ApiProperty({
    description: 'New system role for the user',
    enum: SystemRole,
    example: SystemRole.ADMIN,
  })
  @IsEnum(SystemRole)
  role: SystemRole;
}
