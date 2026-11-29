import { ApiProperty } from '@nestjs/swagger';
import { ArrayMinSize, IsArray, IsUUID } from 'class-validator';

export class AdminAssignRolesDto {
  @ApiProperty({
    description: 'UUIDs of the custom roles to assign to the user',
    type: [String],
    example: ['uuid-1', 'uuid-2'],
  })
  @IsArray()
  @ArrayMinSize(1)
  @IsUUID('all', { each: true })
  customRoleIds: string[];
}
