export interface PaginatedResult<T> {
  data: T[];
  total: number;
  page: number;
  limit: number;
  offset: number;
}

export function buildPaginationArgs(limit = 20, offset = 0) {
  return { take: limit, skip: offset };
}

export function paginatedResponse<T>(
  data: T[],
  total: number,
  limit: number,
  offset: number,
): PaginatedResult<T> {
  return {
    data,
    total,
    page: Math.floor(offset / limit) + 1,
    limit,
    offset,
  };
}
