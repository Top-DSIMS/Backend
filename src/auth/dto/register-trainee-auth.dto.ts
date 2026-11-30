import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsEmail,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  MinLength,
} from 'class-validator';

export class RegisterTraineeAuthDto {
  @ApiProperty({ example: 'Abebe Kebede' })
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  name: string;

  @ApiProperty({ format: 'email', example: 'trainee@example.com' })
  @IsEmail()
  email: string;

  @ApiProperty({ minLength: 8, example: 'S3cur3P@ss!' })
  @IsString()
  @MinLength(8)
  @MaxLength(256)
  password: string;

  @ApiPropertyOptional({ example: '+251911000000' })
  @IsOptional()
  @IsString()
  @MaxLength(32)
  phoneNumber?: string;

  @ApiPropertyOptional({
    description: 'Optional branch to join as TRAINEE membership',
  })
  @IsOptional()
  @IsUUID()
  branchId?: string;
}
