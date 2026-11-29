import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsOptional, IsString } from 'class-validator';

import { PaginationDto } from '../../../common/dto/pagination.dto';

const SORT_BY_FIELDS = ['createdAt', 'updatedAt'] as const;

export class ListAdminsQueryDto extends PaginationDto {
  @ApiPropertyOptional({
    description: 'Search in linked user name, email, or referenceId',
    example: 'john',
  })
  @IsOptional()
  @IsString()
  search?: string;

  @ApiPropertyOptional({
    description: 'Sort field',
    enum: SORT_BY_FIELDS,
  })
  @IsOptional()
  @IsIn(SORT_BY_FIELDS)
  override sortBy?: (typeof SORT_BY_FIELDS)[number];
}
