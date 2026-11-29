import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsOptional, IsString, IsUUID } from 'class-validator';
import { DocumentSecurityLevel } from './create-document.dto';

export class UploadDocumentDto {
  @ApiProperty({
    description:
      'Polymorphic entity type this document is attached to (e.g. "Project", "Task", "Workspace")',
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
      'Category/folder label for the upload path (e.g. "attachments", "reports")',
    example: 'attachments',
    default: 'general',
  })
  @IsOptional()
  @IsString()
  category?: string;

  @ApiPropertyOptional({
    description:
      'Display name override. Defaults to the original filename if not provided.',
    example: 'Project Charter v1.pdf',
  })
  @IsOptional()
  @IsString()
  name?: string;

  @ApiPropertyOptional({
    description: 'Optional description of the document contents',
    example: 'Initial project charter approved by steering committee.',
  })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiPropertyOptional({
    description: 'Security classification of the document',
    enum: DocumentSecurityLevel,
    default: DocumentSecurityLevel.INTERNAL,
  })
  @IsOptional()
  @IsEnum(DocumentSecurityLevel)
  securityLevel?: DocumentSecurityLevel;

  /** Set by controller from multipart `isProjectInitiation` (string "true" / "false"). */
  @ApiPropertyOptional({
    description:
      'When true, marks the document as a project initiating document (e.g. wizard step after project create)',
    default: false,
  })
  isProjectInitiation?: boolean;
}
