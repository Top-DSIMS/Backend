import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

/** Public active currency row (matches Prisma `Currency` subset). */
export class PublicCurrencyRowDto {
  @ApiProperty({ example: 'ETB' })
  code: string;

  @ApiProperty({ example: 'Ethiopian Birr' })
  name: string;

  @ApiProperty({ example: 'Br' })
  symbol: string;

  @ApiProperty({ example: 2 })
  decimalPlaces: number;

  @ApiProperty({ example: true })
  isActive: boolean;

  @ApiProperty({ example: false })
  isDefault: boolean;

  @ApiProperty()
  createdAt: Date;

  @ApiProperty()
  updatedAt: Date;
}

export class WalletBalanceSwaggerDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  walletId: string;

  @ApiProperty({ example: 'USD' })
  currencyCode: string;

  @ApiProperty({
    example: '100.0000',
    description: 'Decimal as string in JSON',
  })
  available: string;

  @ApiProperty({ example: '0.0000' })
  locked: string;

  @ApiProperty({ example: '0.0000' })
  totalEarned: string;

  @ApiProperty({ example: '0.0000' })
  totalWithdrawn: string;

  @ApiProperty()
  createdAt: Date;

  @ApiProperty()
  updatedAt: Date;
}

export class WalletCoreSwaggerDto {
  @ApiProperty()
  id: string;

  @ApiProperty({ example: 'WAL-XXXX' })
  referenceId: string;

  @ApiProperty({ enum: ['USER', 'PLATFORM'] })
  ownerType: string;

  @ApiPropertyOptional({ nullable: true })
  ownerId?: string | null;

  @ApiProperty({ enum: ['ACTIVE', 'LOCKED', 'FROZEN', 'CLOSED'] })
  status: string;

  @ApiProperty()
  isLocked: boolean;

  @ApiPropertyOptional({ nullable: true })
  lockReason?: string | null;

  @ApiPropertyOptional({ nullable: true })
  lockedAt?: Date | null;

  @ApiPropertyOptional({ nullable: true })
  lockedByUserId?: string | null;

  @ApiProperty()
  createdAt: Date;

  @ApiProperty()
  updatedAt: Date;
}

/** Response body of `GET /financial/wallet/me` (inside global `{ success, data }` envelope). */
export class MyWalletResponseDto {
  @ApiProperty({ type: WalletCoreSwaggerDto })
  wallet: WalletCoreSwaggerDto;

  @ApiProperty({ type: [WalletBalanceSwaggerDto] })
  balances: WalletBalanceSwaggerDto[];
}

/** One wallet row from admin list (Prisma `Wallet` + `balances`). */
export class WalletWithBalancesDto extends WalletCoreSwaggerDto {
  @ApiProperty({ type: [WalletBalanceSwaggerDto] })
  balances: WalletBalanceSwaggerDto[];
}

/** Response body of `GET /admin/financial/wallets` list. */
export class AdminWalletListResponseDto {
  @ApiProperty({ type: [WalletWithBalancesDto] })
  data: WalletWithBalancesDto[];

  @ApiProperty({ example: 42 })
  total: number;
}
