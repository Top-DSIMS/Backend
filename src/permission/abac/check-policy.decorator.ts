import { SetMetadata } from '@nestjs/common';
import type { PolicyContextFactory } from './types';

export const CHECK_POLICY_KEY = 'CHECK_POLICY';

/**
 * Attach an ABAC policy check to a route handler.
 *
 * @example
 * ```ts
 * @Get(':id')
 * @CheckPolicy((req) => ({
 *   action: 'read',
 *   user: { id: req.user.id, roles: [req.user.role] },
 *   resource: { type: 'document', attributes: { id: req.params.id } },
 *   environment: { time: new Date().toISOString() },
 * }))
 * findOne(@Param('id') id: string) { ... }
 * ```
 */
export const CheckPolicy = (factory: PolicyContextFactory) =>
  SetMetadata(CHECK_POLICY_KEY, factory);
