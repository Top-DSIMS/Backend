import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class PermissionRepository {
  constructor(private readonly prisma: PrismaService) {}

  findAllPolicies() {
    return this.prisma.client.policy.findMany();
  }

  findPolicyById(id: string) {
    return this.prisma.client.policy.findUnique({ where: { id } });
  }

  createPolicy(data: {
    name: string;
    description?: string;
    effect: string;
    priority?: number;
    target?: unknown;
    conditions?: unknown;
  }) {
    return this.prisma.client.policy.create({
      data: {
        name: data.name,
        description: data.description,
        effect: data.effect as 'ALLOW' | 'DENY',
        priority: data.priority ?? 0,
        target: (data.target ?? {}) as object,
        conditions: (data.conditions ?? {}) as object,
      },
    });
  }

  updatePolicy(
    id: string,
    data: { name?: string; description?: string; effect?: string },
  ) {
    return this.prisma.client.policy.update({
      where: { id },
      data: {
        ...(data.name !== undefined && { name: data.name }),
        ...(data.description !== undefined && {
          description: data.description,
        }),
        ...(data.effect !== undefined && {
          effect: data.effect as 'ALLOW' | 'DENY',
        }),
      },
    });
  }

  deletePolicy(id: string) {
    return this.prisma.client.policy.delete({ where: { id } });
  }

  findAllCustomRoles(opts?: {
    search?: string;
    scopeType?: 'global' | 'workspace' | 'project';
    isSystem?: boolean;
  }) {
    type FindManyArgs = NonNullable<
      Parameters<typeof this.prisma.client.customRole.findMany>[0]
    >;
    const where: NonNullable<FindManyArgs['where']> = {};

    if (opts?.search?.trim()) {
      const term = opts.search.trim();
      where.OR = [
        { name: { contains: term, mode: 'insensitive' } },
        { slug: { contains: term, mode: 'insensitive' } },
        { description: { contains: term, mode: 'insensitive' } },
      ];
    }
    if (opts?.scopeType) {
      where.scopeType = opts.scopeType;
    }
    if (opts?.isSystem !== undefined && opts?.isSystem !== null) {
      where.isSystem = opts.isSystem;
    }

    return this.prisma.client.customRole.findMany({
      where,
      orderBy: { name: 'asc' },
      include: {
        permissions: {
          include: { permissionResource: true, permissionAction: true },
        },
      },
    });
  }

  findCustomRoleById(id: string) {
    return this.prisma.client.customRole.findUnique({
      where: { id },
      include: {
        permissions: {
          include: { permissionResource: true, permissionAction: true },
        },
      },
    });
  }

  createCustomRole(data: {
    slug: string;
    name: string;
    description?: string;
    isSystem?: boolean;
    scopeType?: 'global' | 'workspace' | 'project' | null;
  }) {
    return this.prisma.client.customRole.create({ data: data as any });
  }

  updateCustomRole(
    id: string,
    data: {
      name?: string;
      description?: string;
      scopeType?: 'global' | 'workspace' | 'project' | null;
    },
  ) {
    return this.prisma.client.customRole.update({
      where: { id },
      data: data as any,
    });
  }

  deleteCustomRole(id: string) {
    return this.prisma.client.customRole.delete({ where: { id } });
  }

  assignRolePermission(
    customRoleId: string,
    permissionResourceId: string,
    permissionActionId: string,
  ) {
    return this.prisma.client.rolePermission.upsert({
      where: {
        customRoleId_permissionResourceId_permissionActionId: {
          customRoleId,
          permissionResourceId,
          permissionActionId,
        },
      },
      create: { customRoleId, permissionResourceId, permissionActionId },
      update: {},
    });
  }

  assignUserRole(userId: string, customRoleId: string) {
    return this.prisma.client.userCustomRole.upsert({
      where: { userId_customRoleId: { userId, customRoleId } },
      create: { userId, customRoleId },
      update: {},
    });
  }

  removeUserRole(userId: string, customRoleId: string) {
    return this.prisma.client.userCustomRole.delete({
      where: { userId_customRoleId: { userId, customRoleId } },
    });
  }

  removeRolePermission(id: string) {
    return this.prisma.client.rolePermission.delete({ where: { id } });
  }

  findPolicyVersions(policyId: string) {
    return this.prisma.client.policyVersion.findMany({
      where: { policyId },
      orderBy: { version: 'desc' },
    });
  }

  findUsersByCustomRole(customRoleId: string) {
    return this.prisma.client.userCustomRole.findMany({
      where: { customRoleId },
      include: {
        user: {
          select: {
            id: true,
            referenceId: true,
            name: true,
            email: true,
            role: true,
            status: true,
            avatar: true,
            isEmailVerified: true,
            createdAt: true,
          },
        },
      },
    });
  }

  findAllResources() {
    return this.prisma.client.permissionResource.findMany({
      orderBy: { category: 'asc' },
    });
  }

  findAllActions() {
    return this.prisma.client.permissionAction.findMany({
      orderBy: { slug: 'asc' },
    });
  }
}
