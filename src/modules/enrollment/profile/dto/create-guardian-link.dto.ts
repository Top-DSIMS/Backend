import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsBoolean,
  IsEmail,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  MinLength,
  ValidateIf,
} from 'class-validator';

export class CreateGuardianLinkDto {
  @ApiPropertyOptional({
    description: 'Existing guardian user id (if already registered)',
  })
  @IsOptional()
  @IsUUID()
  guardianUserId?: string;

  @ApiPropertyOptional({
    description: 'Create/link by guardian email when user id not provided',
  })
  @ValidateIf((o: CreateGuardianLinkDto) => !o.guardianUserId)
  @IsEmail()
  guardianEmail?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  guardianName?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(32)
  guardianPhone?: string;

  @ApiPropertyOptional({ example: 'parent' })
  @IsOptional()
  @IsString()
  @MaxLength(64)
  relationship?: string;

  @ApiProperty({ default: true })
  @IsBoolean()
  consentAccepted: boolean;
}
