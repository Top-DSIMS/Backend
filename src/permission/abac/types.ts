import { z } from 'zod';

/**
 * Type definitions for the Policy Engine (ABAC - Attribute-Based Access Control)
 * This module exports all types, schemas, and error classes used by the PolicyEngineService.
 */

// ── Condition types ────────────────────────────────────────────────────────────

export type Condition =
  | { type: 'allOf'; conditions: Condition[] }
  | { type: 'anyOf'; conditions: Condition[] }
  | { type: 'not'; condition?: Condition }
  | { type: 'attribute'; attribute: string; operator: string; value?: any };

// ── Policy target ──────────────────────────────────────────────────────────────

export type PolicyTarget = {
  roles?: string[];
  users?: string[];
  groups?: string[];
  resources: string[];
  actions: string[];
};

// ── Policy ─────────────────────────────────────────────────────────────────────

export type Policy = {
  id: string;
  name?: string;
  effect: 'allow' | 'deny';
  description?: string;
  priority: number;
  target: PolicyTarget;
  conditions: Condition;
  isActive?: boolean;
  createdAt?: string;
  updatedAt?: string;
};

// ── Evaluation context ─────────────────────────────────────────────────────────

export type AttributeContext = {
  action: string;
  user: {
    id: string;
    roles: string[];
    groups?: string[];
    department?: string;
    attributes?: Record<string, any>;
    [key: string]: any;
  };
  resource: {
    type: string;
    id?: string;
    ownerId?: string;
    attributes?: Record<string, any>;
    [key: string]: any;
  };
  environment: {
    time: string;
    date?: string;
    ip?: string;
    location?: string;
    [key: string]: any;
  };
};

/**
 * Metadata shape attached to a route via @CheckPolicy().
 * The factory receives the request and must return an AttributeContext.
 */
export type PolicyContextFactory = (request: any) => AttributeContext;

// ── Zod schemas ────────────────────────────────────────────────────────────────

export const conditionSchema: z.ZodType<Condition> = z.lazy(() =>
  z.discriminatedUnion('type', [
    z.object({
      type: z.literal('allOf'),
      conditions: z.array(z.lazy(() => conditionSchema)),
    }),
    z.object({
      type: z.literal('anyOf'),
      conditions: z.array(z.lazy(() => conditionSchema)),
    }),
    z.object({
      type: z.literal('not'),
      condition: z.lazy(() => conditionSchema).optional(),
    }),
    z.object({
      type: z.literal('attribute'),
      attribute: z.string(),
      operator: z.string(),
      value: z.any().optional().default(null),
    }),
  ]),
);

export const policySchema = z.object({
  id: z.string(),
  name: z.string().optional(),
  effect: z.enum(['allow', 'deny']),
  description: z.string().optional(),
  priority: z.number().int().positive(),
  target: z.object({
    roles: z.array(z.string()).optional(),
    users: z.array(z.string()).optional(),
    groups: z.array(z.string()).optional(),
    resources: z.array(z.string()).nonempty(),
    actions: z.array(z.string()).nonempty(),
  }),
  conditions: conditionSchema,
});

// ── Custom errors ──────────────────────────────────────────────────────────────

export class PolicyValidationError extends Error {
  constructor(
    message: string,
    public readonly zodError?: z.ZodError,
  ) {
    super(
      zodError
        ? `${message}: ${zodError.issues.map((e: any) => e.message).join(', ')}`
        : message,
    );
    this.name = 'PolicyValidationError';
  }
}

export class PolicyEvaluationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'PolicyEvaluationError';
  }
}
