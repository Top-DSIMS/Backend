import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, MaxLength } from 'class-validator';
import { PaginationDto } from '../../../../common/dto/pagination.dto';

export class ListWalletsQueryDto extends PaginationDto {
  @ApiPropertyOptional({
    description:
      'Partial match on user email or user referenceId (case-insensitive)',
  })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  search?: string;
}
