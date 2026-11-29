import { PrismaService } from '@/prisma/prisma.service';
import type { AttributeContext } from '@/permission/abac/types';
import { PolicyValidationError } from '@/permission/abac/types';
import { PolicyEngineService } from '@/permission/abac/engine';

function mkContext(overrides?: Partial<AttributeContext>): AttributeContext {
  return {
    action: 'read',
    user: { id: 'u1', roles: ['ADMIN'] },
    resource: { type: 'doc' },
    environment: { time: new Date().toISOString() },
    ...overrides,
  } as AttributeContext;
}

const trueCondition = { type: 'allOf' as const, conditions: [] };

describe('PolicyEngineService', () => {
  it('evaluate returns false when not initialized', () => {
    const prisma = {
      client: { policy: { findMany: jest.fn() } },
    } as unknown as PrismaService;
    const engine = new PolicyEngineService(prisma);
    expect(engine.evaluate(mkContext())).toBe(false);
  });

  it('evaluate returns true when allow policy matches', async () => {
    const prisma = {
      client: { policy: { findMany: jest.fn().mockResolvedValue([]) } },
    } as unknown as PrismaService;
    const engine = new PolicyEngineService(prisma);
    await engine.initialize();
    engine.addPolicy({
      id: 'allow-doc-read',
      effect: 'allow',
      priority: 10,
      target: {
        roles: ['ADMIN'],
        resources: ['doc'],
        actions: ['read'],
      },
      conditions: trueCondition,
    });
    expect(
      engine.evaluate(
        mkContext({
          user: { id: 'u1', roles: ['ADMIN'] },
          resource: { type: 'doc' },
          action: 'read',
        }),
      ),
    ).toBe(true);
  });

  it('evaluate returns false when higher-priority deny matches first', async () => {
    const prisma = {
      client: { policy: { findMany: jest.fn().mockResolvedValue([]) } },
    } as unknown as PrismaService;
    const engine = new PolicyEngineService(prisma);
    await engine.initialize();
    engine.addPolicy({
      id: 'deny-doc-read',
      effect: 'deny',
      priority: 100,
      target: { resources: ['doc'], actions: ['read'] },
      conditions: trueCondition,
    });
    engine.addPolicy({
      id: 'allow-doc-read',
      effect: 'allow',
      priority: 1,
      target: { resources: ['doc'], actions: ['read'] },
      conditions: trueCondition,
    });
    expect(
      engine.evaluate(
        mkContext({
          user: { id: 'u1', roles: ['READER'] },
          resource: { type: 'doc' },
          action: 'read',
        }),
      ),
    ).toBe(false);
  });

  it('evaluate returns false when no applicable policy', async () => {
    const prisma = {
      client: { policy: { findMany: jest.fn().mockResolvedValue([]) } },
    } as unknown as PrismaService;
    const engine = new PolicyEngineService(prisma);
    await engine.initialize();
    expect(
      engine.evaluate(
        mkContext({
          user: { id: 'u1', roles: ['READER'] },
          resource: { type: 'other' },
          action: 'read',
        }),
      ),
    ).toBe(false);
  });

  it('addPolicy throws PolicyValidationError for invalid policy', () => {
    const prisma = {
      client: { policy: { findMany: jest.fn() } },
    } as unknown as PrismaService;
    const engine = new PolicyEngineService(prisma);
    expect(() =>
      engine.addPolicy({
        id: 'bad',
        effect: 'allow',
        priority: 0,
        target: { resources: ['x'], actions: ['y'] },
        conditions: trueCondition,
      } as never),
    ).toThrow(PolicyValidationError);
  });
});
