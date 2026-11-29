import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  Logger,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';

import { PolicyEngineService } from './engine';
import { CHECK_POLICY_KEY } from './check-policy.decorator';
import type { PolicyContextFactory } from './types';

/**
 * Guard that enforces ABAC policies attached via @CheckPolicy().
 * Apply this guard at the controller or handler level alongside @CheckPolicy().
 *
 * @example
 * ```ts
 * @UseGuards(AbacGuard)
 * @CheckPolicy((req) => ({ ... }))
 * @Get(':id')
 * findOne() { ... }
 * ```
 */
@Injectable()
export class AbacGuard implements CanActivate {
  private readonly logger = new Logger(AbacGuard.name);

  constructor(
    private readonly reflector: Reflector,
    private readonly policyEngine: PolicyEngineService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const factory = this.reflector.getAllAndOverride<
      PolicyContextFactory | undefined
    >(CHECK_POLICY_KEY, [context.getHandler(), context.getClass()]);

    // No @CheckPolicy decorator — pass through
    if (!factory) return true;

    const request = context.switchToHttp().getRequest();

    let attributeContext: ReturnType<PolicyContextFactory>;
    try {
      attributeContext = factory(request);
    } catch (error) {
      this.logger.error(
        'Failed to build AttributeContext from factory:',
        error,
      );
      throw new ForbiddenException('Access denied');
    }

    const allowed = await this.policyEngine.evaluateAsync(attributeContext);

    if (!allowed) {
      throw new ForbiddenException(
        `Access denied: ${attributeContext.user.roles} cannot perform ` +
          `'${attributeContext.action}' on '${attributeContext.resource.type}'`,
      );
    }

    return true;
  }
}
