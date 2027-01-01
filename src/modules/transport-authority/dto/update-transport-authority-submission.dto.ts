import {
  IsEmail,
  IsEnum,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';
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
  @MaxLength(255)
  authorityName?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsEmail()
  @MaxLength(255)
  authorityEmail?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  notes?: string;
}
