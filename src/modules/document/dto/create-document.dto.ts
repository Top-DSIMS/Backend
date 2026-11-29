import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsBoolean,
  IsEnum,
  IsOptional,
  IsString,
  IsUUID,
} from 'class-validator';

export enum DocumentSecurityLevel {
  PUBLIC = 'PUBLIC',
  INTERNAL = 'INTERNAL',
  CONFIDENTIAL = 'CONFIDENTIAL',
  RESTRICTED = 'RESTRICTED',
}

export class CreateDocumentDto {
  @ApiProperty({
    description: 'Display name of the document',
    example: 'Project Charter v1.pdf',
  })
  @IsString()
  name: string;

  @ApiPropertyOptional({
    description: 'Optional description of the document contents',
    example: 'Initial project charter approved by steering committee.',
  })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiProperty({
    description: 'Publicly accessible URL of the uploaded file',
    example: 'https://storage.example.com/docs/charter-v1.pdf',
  })
  @IsString()
  fileUrl: string;

  @ApiPropertyOptional({
    description: 'MIME type of the file',
    example: 'application/pdf',
  })
  @IsOptional()
  @IsString()
  mimeType?: string;

  @ApiPropertyOptional({
    description: 'Security classification of the document',
    enum: DocumentSecurityLevel,
    default: DocumentSecurityLevel.INTERNAL,
    example: DocumentSecurityLevel.INTERNAL,
  })
  @IsOptional()
  @IsEnum(DocumentSecurityLevel)
  securityLevel?: DocumentSecurityLevel;

  @ApiPropertyOptional({
    description: 'UUID of the folder this document belongs to',
    example: 'd4e5f6a7-b8c9-0123-defa-234567890123',
  })
  @IsOptional()
  @Transform(({ value }) =>
    value === '' || value === null ? undefined : value,
  )
  @IsString()
  @IsUUID()
  folderId?: string;

  @ApiProperty({
    description:
      'Polymorphic entity type this document is attached to (e.g. "Project", "Task")',
    example: 'Project',
  })
  @IsString()
  entityType: string;

  @ApiProperty({
    description: 'UUID of the entity this document is attached to',
    example: 'a1b2c3d4-e5f6-7890-abcd-ef1234567890',
  })
  @IsString()
  @IsUUID()
  entityId: string;

  @ApiPropertyOptional({
    description:
      'When true, marks the document as a project initiating document',
    default: false,
  })
  @IsOptional()
  @IsBoolean()
  isProjectInitiation?: boolean;
}
