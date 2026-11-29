import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsNotEmpty, IsString } from 'class-validator';

export class AssignUserRoleDto {
  @ApiProperty({
    description:
      'User identifier: UUID, referenceId (e.g. SYN-USR-00001), or Better Auth user id',
  })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @IsNotEmpty({ message: 'userId must not be empty' })
  userId: string;
}
