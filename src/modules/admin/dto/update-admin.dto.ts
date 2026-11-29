import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsOptional } from 'class-validator';

export class UpdateAdminDto {
  @ApiPropertyOptional({
    description: 'Update super-admin privileges',
    example: true,
  })
  @IsOptional()
  @IsBoolean()
  isSuperAdmin?: boolean;
}
