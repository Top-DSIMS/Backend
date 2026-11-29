import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsNotEmpty, IsOptional, IsString } from 'class-validator';

export class CreateAdminDto {
  @ApiProperty({
    description:
      'User to promote to admin: UUID, referenceId, or Better Auth user id',
    example: 'a1b2c3d4-e5f6-7890-abcd-ef1234567890',
  })
  @IsString()
  @IsNotEmpty({ message: 'userId must not be empty' })
  userId: string;

  @ApiPropertyOptional({
    description: 'Whether this admin has super-admin privileges',
    default: false,
    example: false,
  })
  @IsOptional()
  @IsBoolean()
  isSuperAdmin?: boolean;
}
