import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString } from 'class-validator';

export class RejectApprovalDto {
  @ApiPropertyOptional({
    description: 'Reason for rejection',
    example: 'Budget exceeds limit.',
  })
  @IsOptional()
  @IsString()
  comment?: string;
}
