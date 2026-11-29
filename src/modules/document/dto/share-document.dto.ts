import { ApiProperty } from '@nestjs/swagger';
import { IsEnum, IsString } from 'class-validator';

export enum DocumentPermissionType {
  VIEW_ONLY = 'VIEW_ONLY',
  COMMENT_ONLY = 'COMMENT_ONLY',
  EDIT = 'EDIT',
  DOWNLOAD = 'DOWNLOAD',
}

export class ShareDocumentDto {
  @ApiProperty({
    description: 'Type of entity being shared with (e.g. "User", "Group")',
    example: 'User',
  })
  @IsString()
  sharedWithType: string;

  @ApiProperty({
    description:
      'Entity id (User or Group): for User, can be UUID, referenceId, or Better Auth id',
    example: 'a1b2c3d4-e5f6-7890-abcd-ef1234567890',
  })
  @IsString()
  sharedWithId: string;

  @ApiProperty({
    description: 'Permission level granted',
    enum: DocumentPermissionType,
    example: DocumentPermissionType.VIEW_ONLY,
  })
  @IsEnum(DocumentPermissionType)
  permission: DocumentPermissionType;
}
