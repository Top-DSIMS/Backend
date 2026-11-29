import { ApiProperty } from '@nestjs/swagger';

export class ApiResponseDto<T> {
  @ApiProperty({ example: true })
  success: boolean;

  data: T;

  @ApiProperty({ example: 200 })
  statusCode: number;

  @ApiProperty({ example: '2026-02-27T10:00:00.000Z' })
  timestamp: string;

  constructor(data: T, statusCode = 200) {
    this.success = true;
    this.data = data;
    this.statusCode = statusCode;
    this.timestamp = new Date().toISOString();
  }
}

export class ApiErrorResponseDto {
  @ApiProperty({ example: false })
  success = false as const;

  @ApiProperty({ example: 400 })
  statusCode: number;

  @ApiProperty({ example: 'Validation failed' })
  message: string;

  @ApiProperty({ example: 'Bad Request' })
  error: string;

  @ApiProperty({ example: 'abc-123', nullable: true })
  correlationId: string | null;

  @ApiProperty({ example: '2026-02-27T10:00:00.000Z' })
  timestamp: string;

  @ApiProperty({ example: '/api/v1/projects' })
  path: string;
}
