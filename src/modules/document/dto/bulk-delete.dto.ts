import { ApiProperty } from '@nestjs/swagger';
import { ArrayMinSize, IsArray, IsString } from 'class-validator';

export class BulkDeleteDto {
  @ApiProperty({
    description: 'Array of document referenceIds to delete',
    example: ['DOC-abc12345', 'DOC-xyz98765'],
    type: [String],
  })
  @IsArray()
  @ArrayMinSize(1)
  @IsString({ each: true })
  referenceIds: string[];
}
