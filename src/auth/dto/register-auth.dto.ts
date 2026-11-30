import { ApiProperty } from '@nestjs/swagger';
import { IsEmail, IsString, MaxLength, MinLength } from 'class-validator';

export class RegisterAuthDto {
  @ApiProperty({ example: 'Kalab Amssalu' })
  @IsString()
  @MinLength(1, { message: 'name must not be empty' })
  @MaxLength(200)
  name: string;

  @ApiProperty({ format: 'email', example: 'admin@top-ds-ims.local' })
  @IsEmail()
  email: string;

  @ApiProperty({ minLength: 8, example: 'S3cur3P@ss!' })
  @IsString()
  @MinLength(8, { message: 'password must be at least 8 characters' })
  @MaxLength(256)
  password: string;
}
