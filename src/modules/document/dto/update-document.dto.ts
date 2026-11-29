import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsEnum, IsOptional, IsString, IsUUID } from 'class-validator';
import { DocumentSecurityLevel } from './create-document.dto';

export class UpdateDocumentDto {
  @ApiPropertyOptional({
    description: 'Updated document name',
    example: 'Project Charter v2.pdf',
  })
  @IsOptional()
  @IsString()
  name?: string;

  @ApiPropertyOptional({ description: 'Updated description' })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiPropertyOptional({
    description: 'Updated security classification',
    enum: DocumentSecurityLevel,
    example: DocumentSecurityLevel.CONFIDENTIAL,
  })
  @IsOptional()
  @IsEnum(DocumentSecurityLevel)
  securityLevel?: DocumentSecurityLevel;

  @ApiPropertyOptional({
    description: 'Updated folder UUID',
    example: 'd4e5f6a7-b8c9-0123-defa-234567890123',
  })
  @IsOptional()
  @Transform(({ value }) =>
    value === '' || value === null ? undefined : value,
  )
  @IsString()
  @IsUUID()
  folderId?: string;
}
