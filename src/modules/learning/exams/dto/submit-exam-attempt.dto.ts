import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsUUID,
  ValidateNested,
} from 'class-validator';

export class SubmittedAnswerItemDto {
  @ApiProperty({ description: 'Question UUID assigned to this attempt' })
  @IsUUID()
  questionId!: string;

  @ApiProperty({ description: 'Selected option UUID belonging to questionId' })
  @IsUUID()
  selectedOptionId!: string;
}

export class SubmitExamAttemptDto {
  @ApiProperty({
    type: [SubmittedAnswerItemDto],
    description:
      'Selected answers for questions assigned to this attempt. Scores and correctness are computed exclusively by the backend.',
  })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(200)
  @ValidateNested({ each: true })
  @Type(() => SubmittedAnswerItemDto)
  answers!: SubmittedAnswerItemDto[];
}
