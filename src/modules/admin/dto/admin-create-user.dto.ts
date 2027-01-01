import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsBoolean,
  IsEmail,
  IsEnum,
  IsOptional,
  IsString,
  MinLength,
} from 'class-validator';
import { SystemRole } from './admin-update-role.dto';

/** Operational roles an admin can hand out; the values are authority bundle slugs. */
export enum StaffRole {
  STAFF = 'staff',
  REGISTRAR = 'registrar',
  MANAGEMENT = 'management',
  TRAINER = 'trainer',
  THEORY_TEACHER = 'theory_teacher',
  APPROVAL_OFFICER = 'approval_officer',
}

export class AdminCreateUserDto {
  @ApiProperty({ description: 'Full display name', example: 'Kalab Amssalu' })
  @IsString()
  name: string;

  @ApiProperty({
    description: 'Unique email address',
    example: 'admin@top-ds-ims.local',
  })
  @IsEmail()
  email: string;

  @ApiProperty({
    description: 'Password (min 8 characters)',
    example: 'S3cur3P@ss!',
  })
  @IsString()
  @MinLength(8)
  password: string;

  @ApiPropertyOptional({
    description: 'System role to assign',
    enum: SystemRole,
    default: SystemRole.USER,
  })
  @IsOptional()
  @IsEnum(SystemRole)
  role?: SystemRole;

  @ApiPropertyOptional({
    description:
      'What the staff member may do. Not allowed together with an ADMIN or SUPER_ADMIN role, which has its own permissions.',
    enum: StaffRole,
    default: StaffRole.STAFF,
  })
  @IsOptional()
  @IsEnum(StaffRole)
  staffRole?: StaffRole;

  @ApiPropertyOptional({
    description:
      'Immediately mark the email as verified (skips verification email)',
    default: false,
  })
  @IsOptional()
  @IsBoolean()
  verifyEmail?: boolean;
}
