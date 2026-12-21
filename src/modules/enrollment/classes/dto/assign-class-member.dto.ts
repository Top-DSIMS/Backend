import { ApiProperty } from '@nestjs/swagger';
import { IsUUID } from 'class-validator';

export class AssignClassMemberDto {
  @ApiProperty()
  @IsUUID()
  enrollmentId: string;
}
