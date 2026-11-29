import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString, MaxLength } from 'class-validator';

export class RefreshAuthDto {
  @ApiProperty({
    description: 'Refresh token from the login or register response',
    example: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...',
  })
  @IsString()
  @IsNotEmpty({ message: 'refreshToken is required' })
  @MaxLength(8192)
  refreshToken: string;
}
