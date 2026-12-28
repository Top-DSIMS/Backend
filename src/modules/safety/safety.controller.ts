import {
  BadRequestException,
  Body,
  Controller,
  Param,
  Post,
  Req,
} from '@nestjs/common';
import { CreateAccidentReportSchema } from './dto/accident-report.dto';
import { ReviewAccidentSchema } from './dto/safety-review.dto';
import { SafetyService } from './safety.service';

@Controller('api/v2/safety')
export class SafetyController {
  constructor(private readonly safetyService: SafetyService) {}

  @Post('accidents')
  async create(@Req() req: any) {
    const fields: Record<string, string> = {};
    const photos: Buffer[] = [];

    for await (const part of req.parts()) {
      if (part.type === 'field')
        fields[part.fieldname] = String(part.value ?? '');
      if (part.type === 'file') photos.push(await part.toBuffer());
    }

    const parsed = CreateAccidentReportSchema.parse(fields);
    if (!photos.length)
      throw new BadRequestException('At least one accident photo is required');

    return this.safetyService.reportAccident({ ...parsed, photos });
  }

  @Post('accidents/:id/review')
  review(@Param('id') id: string, @Body() body: unknown) {
    const parsed = ReviewAccidentSchema.parse(body);
    return this.safetyService.reviewFault(
      id,
      parsed.trainerId,
      parsed.decision,
    );
  }
}
