import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsDate, IsEnum, IsOptional, IsUUID } from 'class-validator';
import { LicenseClass } from '../../../../../prisma/generated/client';

export class IssueCertificateDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  traineeProfileId: string;

  @ApiProperty({
    format: 'uuid',
    description: 'Issuing school / branch ID',
  })
  @IsUUID()
  branchId: string;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  courseId?: string;

  @ApiPropertyOptional({ enum: LicenseClass })
  @IsOptional()
  @IsEnum(LicenseClass)
  licenseClass?: LicenseClass;

  @ApiPropertyOptional({
    description: 'Optional certificate expiration timestamp',
  })
  @IsOptional()
  @Type(() => Date)
  @IsDate()
  expiresAt?: Date;
}
