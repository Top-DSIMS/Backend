import { ApiProperty } from '@nestjs/swagger';
import { ArrayMaxSize, IsArray, IsString } from 'class-validator';

export class BulkProcessPayoutsDto {
  @ApiProperty({
    type: [String],
    description: 'Payout request referenceIds (PAY-…)',
    example: ['PAY-ABC123', 'PAY-DEF456'],
  })
  @IsArray()
  @ArrayMaxSize(500)
  @IsString({ each: true })
  referenceIds!: string[];
}
