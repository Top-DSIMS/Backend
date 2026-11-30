import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsOptional, IsUUID } from 'class-validator';
import { LicenseClass } from '../../../../../prisma/generated/client';

export class CreateOnlineEnrollmentDto {
  @ApiProperty()
  @IsUUID()
  packageId: string;

  @ApiPropertyOptional({
    description: 'Defaults to package.licenseClass when omitted',
    enum: LicenseClass,
  })
  @IsOptional()
  @IsEnum(LicenseClass)
  licenseClass?: LicenseClass;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  branchId?: string;
}
