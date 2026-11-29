import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

/** Swagger-only shapes for auth JSON bodies (Better Auth responses). */
export class AuthTokensDto {
  @ApiProperty()
  accessToken: string;

  @ApiProperty()
  refreshToken: string;

  @ApiProperty({ example: 900 })
  expiresIn: number;
}

export class AuthUserBriefDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  email: string;

  @ApiProperty()
  name: string;

  @ApiPropertyOptional()
  referenceId?: string | null;

  @ApiProperty()
  emailVerified: boolean;

  @ApiPropertyOptional({ nullable: true })
  image?: string | null;
}

export class AuthRegisterLoginResponseDto {
  @ApiProperty({ type: AuthUserBriefDto })
  user: AuthUserBriefDto;

  @ApiProperty({ type: AuthTokensDto })
  tokens: AuthTokensDto;
}

export class AuthRefreshResponseDto {
  @ApiProperty()
  accessToken: string;

  @ApiProperty({ example: 900 })
  expiresIn: number;
}
