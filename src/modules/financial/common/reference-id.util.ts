import { randomBytes } from 'crypto';

export function makeReferenceId(prefix: string): string {
  const suffix = randomBytes(5).toString('hex').toUpperCase();
  return `${prefix}-${suffix}`;
}
