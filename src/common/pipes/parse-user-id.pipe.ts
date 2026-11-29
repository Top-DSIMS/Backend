import { BadRequestException, Injectable, PipeTransform } from '@nestjs/common';

/**
 * Accepts both UUID and Better Auth (nanoid/cuid) style user IDs.
 * Better Auth generates IDs like "FYlpm4hwUeefywxwm30I7OHa3b6TOVwI".
 */
@Injectable()
export class ParseUserIdPipe implements PipeTransform<string, string> {
  transform(value: string): string {
    if (!value || typeof value !== 'string') {
      throw new BadRequestException('User ID is required');
    }
    const trimmed = value.trim();
    if (!trimmed) {
      throw new BadRequestException('User ID is required');
    }
    return trimmed;
  }
}
