import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { WalletSharingPermission } from '../../../../../prisma/generated/client';
import {
  IsEnum,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  MinLength,
} from 'class-validator';

export class CreateWalletSharingDto {
  @ApiProperty({ description: 'User id (UUID) to invite' })
  @IsUUID()
  sharedWithUserId!: string;

  @ApiProperty({ description: 'Wallet referenceId (WAL-…)' })
  @IsString()
  @MinLength(4)
  @MaxLength(64)
  walletReferenceId!: string;

  @ApiProperty({ enum: WalletSharingPermission })
  @IsEnum(WalletSharingPermission)
  permission!: WalletSharingPermission;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  message?: string;
}
