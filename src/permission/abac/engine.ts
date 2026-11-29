import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { z } from 'zod';

import { PrismaService } from '../../prisma/prisma.service';
import {
  type AttributeContext,
  type Condition,
  type Policy,
  PolicyEvaluationError,
  PolicyValidationError,
  policySchema,
} from './types';

@Injectable()
export class PolicyEngineService implements OnModuleInit {
  private readonly logger = new Logger(PolicyEngineService.name);

  /** resource:action → sorted Policy[] */
  private policyCache = new Map<string, Policy[]>();

  /** policyId+context → boolean */
  private conditionCache = new Map<string, boolean>();

  private initialized = false;

  constructor(private readonly prisma: PrismaService) {}

  // ── Lifecycle ──────────────────────────────────────────────────────────────

  async onModuleInit(): Promise<void> {
    await this.initialize();
  }

  // ── Initialization ─────────────────────────────────────────────────────────

  async initialize(): Promise<void> {
    try {
      const raw = await this.loadActivePolicies();
      this.validatePolicies(raw);
      this.buildPolicyCache(raw);
      this.initialized = true;
      this.logger.log(`PolicyEngine initialized with ${raw.length} policies`);
    } catch (error) {
      this.logger.error(
        'Failed to initialize PolicyEngine, falling back to empty policies',
        error,
      );
      this.buildPolicyCache([]);
    }
  }

  async reloadPolicies(): Promise<void> {
    this.clearCache();
    await this.initialize();
  }

  // ── Public evaluation API ──────────────────────────────────────────────────

  /**
   * Synchronous evaluation using only in-memory/context attributes.
   * For database-backed attribute checks use evaluateAsync().
   */
  evaluate(context: AttributeContext): boolean {
    if (!this.initialized) {
      this.logger.warn('PolicyEngine not yet initialized — defaulting to deny');
      return false;
    }

    try {
      this.validateContext(context);

      const applicable = this.getApplicablePolicies(
        context.resource.type,
        context.action,
      );
      const ordered = this.getOrderedPoliciesForContext(applicable, context);

      this.logEvaluation(context, applicable.length, ordered.length);

      for (const policy of ordered) {
        const cacheKey = this.buildConditionCacheKey(policy.id, context);
        let result = this.conditionCache.get(cacheKey);

        if (result === undefined) {
          result = this.checkConditions(policy.conditions, context);
          this.conditionCache.set(cacheKey, result);
        }

        this.logger.debug(
          `Policy [${policy.id}] → ${result ? 'MATCH' : 'NO_MATCH'} (effect: ${policy.effect})`,
        );

        if (result) return policy.effect === 'allow';
      }

      this.logger.warn(
        `No matching policy for ${context.user.roles} on ${context.resource.type}:${context.action} — deny`,
      );
      return false;
    } catch (error) {
      this.logger.error('Policy evaluation error (sync):', error);
      return false;
    }
  }

  /**
   * Async evaluation — supports database-backed attribute lookups
   * (e.g. resource.isLocked) in addition to all sync checks.
   */
  async evaluateAsync(context: AttributeContext): Promise<boolean> {
    if (!this.initialized) {
      await this.initialize();
    }

    try {
      this.validateContext(context);

      // Fast-path: check resource lock status before full policy evaluation
      if (
        (context.resource.type === 'course' ||
          context.resource.type === 'lesson') &&
        context.action === 'read' &&
        context.resource.attributes?.id
      ) {
        const locked = await this.checkResourceLockStatus(
          context.resource.type,
          context.resource.attributes.id,
          context.user.id,
        );
        if (locked) return false;
      }

      const applicable = this.getApplicablePolicies(
        context.resource.type,
        context.action,
      );
      const ordered = this.getOrderedPoliciesForContext(applicable, context);

      this.logEvaluation(context, applicable.length, ordered.length);

      for (const policy of ordered) {
        const cacheKey = this.buildConditionCacheKey(policy.id, context);
        let result = this.conditionCache.get(cacheKey);

        if (result === undefined) {
          result = await this.checkConditionsAsync(policy.conditions, context);
          this.conditionCache.set(cacheKey, result);
        }

        this.logger.debug(
          `Policy [${policy.id}] → ${result ? 'MATCH' : 'NO_MATCH'} (effect: ${policy.effect})`,
        );

        if (result) return policy.effect === 'allow';
      }

      this.logger.warn(
        `No matching policy for ${context.user.roles} on ${context.resource.type}:${context.action} — deny`,
      );
      return false;
    } catch (error) {
      this.logger.error('Policy evaluation error (async):', error);
      return false;
    }
  }

  // ── Policy management ──────────────────────────────────────────────────────

  addPolicy(policy: Policy): void {
    const result = policySchema.safeParse(policy);
    if (!result.success) {
      throw new PolicyValidationError('Invalid policy', result.error);
    }

    policy.target.resources.forEach((resource) => {
      policy.target.actions.forEach((action) => {
        const key = this.buildCacheKey(resource, action);
        const existing = this.policyCache.get(key) ?? [];
        this.policyCache.set(
          key,
          [...existing, policy].sort((a, b) => b.priority - a.priority),
        );
      });
    });

    this.logger.debug(`Policy [${policy.id}] added to cache`);
  }

  removePolicy(policyId: string): void {
    let removed = false;
    this.policyCache.forEach((policies, key) => {
      const filtered = policies.filter((p) => p.id !== policyId);
      if (filtered.length !== policies.length) {
        this.policyCache.set(key, filtered);
        removed = true;
      }
    });
    this.logger.debug(
      `Policy [${policyId}] ${removed ? 'removed' : 'not found in cache'}`,
    );
  }

  exportPolicies(): Policy[] {
    const set = new Set<Policy>();
    this.policyCache.forEach((arr) => arr.forEach((p) => set.add(p)));
    return Array.from(set);
  }

  clearCache(): void {
    this.policyCache.clear();
    this.conditionCache.clear();
    this.initialized = false;
    this.logger.debug('Policy cache cleared');
  }

  // ── Database helpers ───────────────────────────────────────────────────────

  /**
   * Load all active policies from the database and map them to the Policy shape.
   */
  private async loadActivePolicies(): Promise<Policy[]> {
    const rows = await this.prisma.client.policy.findMany({
      where: { isActive: true },
    });

    return rows.map((row) => ({
      id: row.id,
      name: row.name ?? undefined,
      description: row.description ?? undefined,
      effect: (row.effect as string).toLowerCase() as 'allow' | 'deny',
      priority: row.priority,
      target: row.target as Policy['target'],
      conditions: row.conditions as Policy['conditions'],
      isActive: row.isActive,
      createdAt: row.createdAt?.toISOString(),
      updatedAt: row.updatedAt?.toISOString(),
    }));
  }

  /**
   * Checks whether a resource is locked for a given user.
   * Extend this method once CourseAccessRestriction / LessonAccessRestriction
   * models are added to the Prisma schema.
   */
  /* eslint-disable @typescript-eslint/no-unused-vars */
  private async checkResourceLockStatus(
    _resourceType: string,
    _resourceId: string,
    _userId: string,
  ): Promise<boolean> {
    /* eslint-enable @typescript-eslint/no-unused-vars */
    return false;
  }

  // ── Validation ─────────────────────────────────────────────────────────────

  private validatePolicies(policies: Policy[]): void {
    const result = z.array(policySchema).safeParse(policies);
    if (!result.success) {
      throw new PolicyValidationError(
        'Invalid policy configuration',
        result.error,
      );
    }
  }

  private validateContext(context: AttributeContext): void {
    if (!context.user || !context.resource || !context.action) {
      throw new PolicyEvaluationError(
        'Invalid context: missing required fields',
      );
    }
  }

  // ── Cache helpers ──────────────────────────────────────────────────────────

  private buildPolicyCache(policies: Policy[]): void {
    policies.forEach((policy) => {
      policy.target.resources.forEach((resource) => {
        policy.target.actions.forEach((action) => {
          const key = this.buildCacheKey(resource, action);
          const existing = this.policyCache.get(key) ?? [];
          this.policyCache.set(key, [...existing, policy]);
        });
      });
    });

    // Sort each bucket by priority descending
    this.policyCache.forEach((bucket, key) => {
      this.policyCache.set(
        key,
        bucket.sort((a, b) => b.priority - a.priority),
      );
    });
  }

  private buildCacheKey(resource: string, action: string): string {
    return `${resource}:${action}`;
  }

  private buildConditionCacheKey(
    policyId: string,
    context: AttributeContext,
  ): string {
    const slim = {
      u: {
        id: context.user.id,
        roles: context.user.roles,
        groups: context.user.groups ?? [],
      },
      r: { type: context.resource.type, id: context.resource.id },
      a: context.action,
    };
    return `${policyId}:${JSON.stringify(slim)}`;
  }

  // ── Policy matching ────────────────────────────────────────────────────────

  private getApplicablePolicies(resource: string, action: string): Policy[] {
    return this.policyCache.get(this.buildCacheKey(resource, action)) ?? [];
  }

  private getOrderedPoliciesForContext(
    applicable: Policy[],
    context: AttributeContext,
  ): Policy[] {
    return applicable
      .filter((p) => this.isTargetMatch(p, context))
      .sort((a, b) => {
        const tierDiff =
          this.getSubjectSpecificityTier(a, context) -
          this.getSubjectSpecificityTier(b, context);
        return tierDiff !== 0 ? tierDiff : b.priority - a.priority;
      });
  }

  private isTargetMatch(policy: Policy, context: AttributeContext): boolean {
    const { roles, users, groups } = policy.target;
    const { user } = context;

    const hasSubjectTarget =
      (roles && roles.length > 0) ||
      (users && users.length > 0) ||
      (groups && groups.length > 0);

    if (hasSubjectTarget) {
      const roleMatch =
        roles?.length && roles.some((r) => user.roles.includes(r));
      const userMatch = users?.length && users.includes(user.id);
      const groupMatch =
        groups?.length &&
        user.groups &&
        groups.some((g) => user.groups!.includes(g));

      if (!roleMatch && !userMatch && !groupMatch) return false;
    }

    return (
      policy.target.resources.includes(context.resource.type) &&
      policy.target.actions.includes(context.action)
    );
  }

  // ── Specificity tiers: user (0) > group (1) > role (2) > general (3) ───────

  private getSubjectSpecificityTier(
    policy: Policy,
    context: AttributeContext,
  ): number {
    const { roles, users, groups } = policy.target;
    const { user } = context;

    if (users?.length && users.includes(user.id)) return 0;
    if (
      groups?.length &&
      user.groups &&
      groups.some((g) => user.groups!.includes(g))
    )
      return 1;
    if (roles?.length && roles.some((r) => user.roles.includes(r))) return 2;
    return 3;
  }

  // ── Condition evaluation (sync) ────────────────────────────────────────────

  private checkConditions(
    condition: Condition,
    context: AttributeContext,
  ): boolean {
    switch (condition.type) {
      case 'allOf':
        return condition.conditions.every((c) =>
          this.checkConditions(c, context),
        );
      case 'anyOf':
        return condition.conditions.some((c) =>
          this.checkConditions(c, context),
        );
      case 'not': {
        const inner = condition.condition;
        if (!inner) {
          throw new PolicyEvaluationError('Invalid condition structure');
        }
        return !this.checkConditions(inner, context);
      }
      case 'attribute':
        return this.evaluateConditionSync(
          condition.attribute,
          condition.operator,
          condition.value,
          context,
        );
      default:
        throw new PolicyEvaluationError('Invalid condition structure');
    }
  }

  private evaluateConditionSync(
    attributePath: string,
    operator: string,
    expectedValue: any,
    context: AttributeContext,
  ): boolean {
    const actual = this.resolveAttributeSync(attributePath, context);
    const expected = this.resolveTemplateIfNeeded(expectedValue, context);
    return this.applyOperator(operator, actual, expected);
  }

  // ── Condition evaluation (async) ───────────────────────────────────────────

  private async checkConditionsAsync(
    condition: Condition,
    context: AttributeContext,
  ): Promise<boolean> {
    switch (condition.type) {
      case 'allOf': {
        const results = await Promise.all(
          condition.conditions.map((c) =>
            this.checkConditionsAsync(c, context),
          ),
        );
        return results.every(Boolean);
      }
      case 'anyOf': {
        const results = await Promise.all(
          condition.conditions.map((c) =>
            this.checkConditionsAsync(c, context),
          ),
        );
        return results.some(Boolean);
      }
      case 'not': {
        const inner = condition.condition;
        if (!inner) {
          throw new PolicyEvaluationError('Invalid condition structure');
        }
        return !(await this.checkConditionsAsync(inner, context));
      }
      case 'attribute':
        return this.evaluateConditionAsync(
          condition.attribute,
          condition.operator,
          condition.value,
          context,
        );
      default:
        throw new PolicyEvaluationError('Invalid condition structure');
    }
  }

  private async evaluateConditionAsync(
    attributePath: string,
    operator: string,
    expectedValue: any,
    context: AttributeContext,
  ): Promise<boolean> {
    const actual = await this.resolveAttributeAsync(attributePath, context);
    const expected = this.resolveTemplateIfNeeded(expectedValue, context);
    return this.applyOperator(operator, actual, expected);
  }

  // ── Attribute resolution ───────────────────────────────────────────────────

  private resolveAttributeSync(path: string, context: AttributeContext): any {
    const [scope, ...keys] = path.split('.');
    switch (scope) {
      case 'user':
        return keys.reduce((obj: any, key) => obj?.[key], context.user);
      case 'resource':
        return keys.reduce((obj: any, key) => obj?.[key], context.resource);
      case 'environment':
        return keys.reduce((obj: any, key) => obj?.[key], context.environment);
      default:
        throw new PolicyEvaluationError(`Invalid attribute scope: ${scope}`);
    }
  }

  private async resolveAttributeAsync(
    path: string,
    context: AttributeContext,
  ): Promise<any> {
    const [scope, ...keys] = path.split('.');
    switch (scope) {
      case 'user':
        return keys.reduce((obj: any, key) => obj?.[key], context.user);
      case 'resource':
        // Resolve database-backed attributes on demand
        if (keys[0] === 'isLocked' && context.resource.attributes?.id) {
          return this.checkResourceLockStatus(
            context.resource.type,
            context.resource.attributes.id,
            context.user.id,
          );
        }
        return keys.reduce((obj: any, key) => obj?.[key], context.resource);
      case 'environment':
        return keys.reduce((obj: any, key) => obj?.[key], context.environment);
      default:
        throw new PolicyEvaluationError(`Invalid attribute scope: ${scope}`);
    }
  }

  private resolveTemplateIfNeeded(value: any, context: AttributeContext): any {
    if (typeof value !== 'string' || !value.includes('{{')) return value;
    return value.replace(/\{\{(.*?)\}\}/g, (_match, path: string) => {
      try {
        return this.resolveAttributeSync(path.trim(), context);
      } catch {
        return _match;
      }
    });
  }

  // ── Operator evaluation ────────────────────────────────────────────────────

  private applyOperator(op: string, a: any, b: any): boolean {
    switch (op.toLowerCase()) {
      case 'equals':
        return a === b;
      case 'notequals':
        return a !== b;
      case 'in':
        return Array.isArray(b) && b.includes(a);
      case 'notin':
        return Array.isArray(b) && !b.includes(a);
      case 'greaterthan':
        return a > b;
      case 'lessthan':
        return a < b;
      case 'contains':
        return typeof a === 'string' && a.includes(b);
      case 'startswith':
        return typeof a === 'string' && a.startsWith(b);
      case 'endswith':
        return typeof a === 'string' && a.endsWith(b);
      case 'between':
        return Array.isArray(b) && b.length === 2 && a >= b[0] && a <= b[1];
      case 'hasrole':
        return Array.isArray(a) && a.includes(b);
      default:
        throw new PolicyEvaluationError(`Unsupported operator: ${op}`);
    }
  }

  // ── Logging helper ─────────────────────────────────────────────────────────

  private logEvaluation(
    context: AttributeContext,
    applicableCount: number,
    matchedCount: number,
  ): void {
    this.logger.debug(
      `Evaluating ${JSON.stringify(context.user.roles)} on ${context.resource.type}:${context.action} — ` +
        `${applicableCount} applicable, ${matchedCount} matched`,
    );
  }
}
