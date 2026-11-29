import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsOptional, IsString, IsUUID } from 'class-validator';

import { PaginationDto } from '../../../common/dto/pagination.dto';

const SECURITY_LEVELS = [
  'PUBLIC',
  'INTERNAL',
  'CONFIDENTIAL',
  'RESTRICTED',
] as const;

export class ListDocumentsQueryDto extends PaginationDto {
  @ApiPropertyOptional({
    description:
      'Filter by the UUID of the entity the documents are attached to',
    example: 'a1b2c3d4-e5f6-7890-abcd-ef1234567890',
  })
  @IsOptional()
  @IsUUID()
  entityId?: string;

  @ApiPropertyOptional({
    description: 'Search in name or description',
  })
  @IsOptional()
  @IsString()
  search?: string;

  @ApiPropertyOptional({
    description: 'Filter by security classification',
    enum: SECURITY_LEVELS,
  })
  @IsOptional()
  @IsIn(SECURITY_LEVELS)
  securityLevel?: (typeof SECURITY_LEVELS)[number];
}
