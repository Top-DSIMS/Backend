import { Injectable, NestMiddleware } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { IncomingMessage, ServerResponse } from 'node:http';
import { runWithContext } from './async-context';

export const CORRELATION_ID_HEADER = 'x-correlation-id';

export function correlationIdMiddleware(
  req: IncomingMessage,
  res: ServerResponse,
  next: () => void,
): void {
  const incomingId = req.headers[CORRELATION_ID_HEADER];
  const correlationId =
    typeof incomingId === 'string' && incomingId.trim()
      ? incomingId.trim()
      : randomUUID();

  res.setHeader(CORRELATION_ID_HEADER, correlationId);

  runWithContext({ correlationId }, () => {
    next();
  });
}

@Injectable()
export class CorrelationIdMiddleware implements NestMiddleware {
  use(req: IncomingMessage, res: ServerResponse, next: () => void): void {
    correlationIdMiddleware(req, res, next);
  }
}
