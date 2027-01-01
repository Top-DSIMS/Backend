import { applyDecorators } from '@nestjs/common';
import { Transform } from 'class-transformer';
import { IsBoolean, IsOptional } from 'class-validator';

/**
 * Optional boolean query parameter. Reads the raw query value: the global pipe
 * converts implicitly first, and there `Boolean('false')` is `true`.
 */
export const QueryBoolean = () =>
  applyDecorators(
    IsOptional(),
    Transform(({ obj, key }) => {
      const raw = (obj as Record<string, unknown>)[key];
      if (raw === 'true' || raw === '1') return true;
      if (raw === 'false' || raw === '0') return false;
      return raw === '' ? undefined : raw;
    }),
    IsBoolean(),
  );
