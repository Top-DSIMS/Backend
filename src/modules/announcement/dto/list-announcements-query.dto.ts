import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString } from 'class-validator';

import { PaginationDto } from '../../../common/dto/pagination.dto';

/**
 * Query params for GET /announcements.
 */
export class ListAnnouncementsQueryDto extends PaginationDto {
  @ApiPropertyOptional({
    description: 'Search in title or content',
  })
  @IsOptional()
  @IsString()
  search?: string;

  @ApiPropertyOptional({
    description: 'Filter by createdAt >= (ISO date)',
  })
  @IsOptional()
  @IsString()
  dateFrom?: string;

  @ApiPropertyOptional({
    description: 'Filter by createdAt <= (ISO date)',
  })
  @IsOptional()
  @IsString()
  dateTo?: string;
}
