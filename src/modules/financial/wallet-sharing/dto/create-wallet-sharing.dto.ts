import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { WalletSharingPermission } from '../../../../../prisma/generated/client';
import {
  IsEnum,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';
import { IsUserId } from '../../../../common/decorators/is-user-id.decorator';

export class CreateWalletSharingDto {
  @ApiProperty({ description: 'User id (UUID) to invite' })
  @IsUserId()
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
