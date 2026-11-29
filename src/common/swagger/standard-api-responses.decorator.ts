import { applyDecorators } from '@nestjs/common';
import { ApiForbiddenResponse, ApiUnauthorizedResponse } from '@nestjs/swagger';

/** Standard auth failure responses for permission-guarded controllers. */
export function ApiStandardAuthResponses(): ReturnType<typeof applyDecorators> {
  return applyDecorators(
    ApiUnauthorizedResponse({
      description: 'Missing or invalid bearer token / session',
    }),
    ApiForbiddenResponse({
      description: 'Insufficient permission for this action',
    }),
  );
}
