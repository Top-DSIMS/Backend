import { BadRequestException, Injectable, PipeTransform } from '@nestjs/common';
import { isUuid } from '../utils/uuid.util';

@Injectable()
export class ParseUuidPipe implements PipeTransform<string, string> {
  transform(value: string): string {
    if (!isUuid(value)) {
      throw new BadRequestException(
        `Validation failed: "${value}" is not a valid UUID`,
      );
    }
    return value.toLowerCase();
  }
}
