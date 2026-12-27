import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  IsUrl,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import {
  LicenseCategory,
  LicenseClass,
  QuestionDifficulty,
} from '../../../../../prisma/generated/client';

export class QuestionOptionDto {
  @ApiProperty({ example: 'A', description: 'Unique key within the question' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(16)
  optionKey!: string;

  @ApiProperty({ example: 'Stop completely before the white line' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(1000)
  text!: string;

  @ApiProperty({
    example: true,
    description:
      'Exactly one option per question must be marked correct (stored securely; never returned to trainees before submission)',
  })
  @IsBoolean()
  isCorrect!: boolean;

  @ApiPropertyOptional({ default: 0 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  sortOrder?: number;
}

export class CreateQuestionDto {
  @ApiProperty({ example: 'Road Signs' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  topic!: string;

  @ApiPropertyOptional({
    enum: QuestionDifficulty,
    default: QuestionDifficulty.MEDIUM,
  })
  @IsOptional()
  @IsEnum(QuestionDifficulty)
  difficulty?: QuestionDifficulty;

  @ApiPropertyOptional({ enum: LicenseClass })
  @IsOptional()
  @IsEnum(LicenseClass)
  licenseClass?: LicenseClass;

  @ApiPropertyOptional({ enum: LicenseCategory })
  @IsOptional()
  @IsEnum(LicenseCategory)
  licenseCategory?: LicenseCategory;

  @ApiPropertyOptional({ default: 'en' })
  @IsOptional()
  @IsString()
  @MaxLength(16)
  language?: string;

  @ApiProperty({ example: 'What must you do at an octagonal red STOP sign?' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(4000)
  prompt!: string;

  @ApiPropertyOptional({
    description: 'Shown to trainees only after they submit an attempt',
  })
  @IsOptional()
  @IsString()
  @MaxLength(4000)
  explanation?: string;

  @ApiPropertyOptional({ example: 'https://cdn.example.com/signs/stop.png' })
  @IsOptional()
  @IsUrl({ require_tld: false })
  @MaxLength(1000)
  imageUrl?: string;

  @ApiPropertyOptional({ description: 'Optional owning course UUID' })
  @IsOptional()
  @IsUUID()
  courseId?: string;

  @ApiPropertyOptional({ description: 'Optional owning module UUID' })
  @IsOptional()
  @IsUUID()
  moduleId?: string;

  @ApiPropertyOptional({ description: 'Optional owning lesson UUID' })
  @IsOptional()
  @IsUUID()
  lessonId?: string;

  @ApiPropertyOptional({ default: true })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  @ApiProperty({ type: [QuestionOptionDto] })
  @IsArray()
  @ArrayMinSize(2)
  @ArrayMaxSize(10)
  @ValidateNested({ each: true })
  @Type(() => QuestionOptionDto)
  options!: QuestionOptionDto[];
}
