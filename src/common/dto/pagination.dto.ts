import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, IsString, Max, Min } from 'class-validator';

export type SortOrder = 'asc' | 'desc';

export class PaginationDto {
  @ApiPropertyOptional({
    description: 'Maximum number of records to return',
    minimum: 1,
    maximum: 100,
    default: 20,
    example: 20,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number = 20;

  @ApiPropertyOptional({
    description: 'Number of records to skip',
    minimum: 0,
    default: 0,
    example: 0,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  offset?: number = 0;

  @ApiPropertyOptional({
    description: 'Sort field (allowed values depend on endpoint)',
    example: 'createdAt',
  })
  @IsOptional()
  @IsString()
  sortBy?: string;

  @ApiPropertyOptional({
    description: 'Sort direction',
    enum: ['asc', 'desc'],
    default: 'desc',
  })
  @IsOptional()
  @IsIn(['asc', 'desc'])
  sortOrder?: SortOrder = 'desc';

  @ApiPropertyOptional({
    description: 'Cursor for cursor-based pagination',
    example: 'uuid-of-last-record',
  })
  @IsOptional()
  @IsString()
  cursor?: string;
}

/**
 * Build Prisma orderBy from sortBy/sortOrder with allowlist. Returns default if sortBy not allowed.
 */
export function buildOrderBy<T extends string>(
  sortBy: string | undefined,
  sortOrder: SortOrder | undefined,
  allowedFields: readonly T[],
  defaultField: T,
): Record<T, 'asc' | 'desc'> {
  const raw = sortBy ?? '';
  const field: T = (allowedFields as readonly string[]).includes(raw)
    ? (raw as T)
    : defaultField;
  return { [field]: sortOrder ?? 'desc' } as Record<T, 'asc' | 'desc'>;
}
