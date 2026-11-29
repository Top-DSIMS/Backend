import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString } from 'class-validator';

export class ResubmitApprovalDto {
  @ApiPropertyOptional({
    description: 'Notes about what was changed',
    example: 'Reduced budget as requested.',
  })
  @IsOptional()
  @IsString()
  comment?: string;
}
