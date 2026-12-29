import { IsEnum, IsOptional, IsString } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { TransportAuthoritySubmissionStatus } from '../../../../prisma/generated/client';

export class UpdateTransportAuthoritySubmissionDto {
  @ApiPropertyOptional({ enum: TransportAuthoritySubmissionStatus })
  @IsOptional()
  @IsEnum(TransportAuthoritySubmissionStatus)
  status?: TransportAuthoritySubmissionStatus;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  authorityName?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  authorityEmail?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  notes?: string;
}
