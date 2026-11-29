import { ApiProperty } from '@nestjs/swagger';
import { IsUUID } from 'class-validator';

export class AssignRolePermissionDto {
  @ApiProperty({ description: 'UUID of the PermissionResource' })
  @IsUUID()
  permissionResourceId: string;

  @ApiProperty({ description: 'UUID of the PermissionAction' })
  @IsUUID()
  permissionActionId: string;
}
