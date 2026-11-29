import { Injectable } from '@nestjs/common';
import { PermissionScope } from '../../../prisma/generated/client';
import { AuthorityBundleScope } from '../../../prisma/generated/client';
import { PrismaService } from '../../prisma/prisma.service';

export type PermissionResponseScope = 'api' | 'ui' | 'frontend' | 'all';

export interface ResourcePermissions {
  canRead: boolean;
  canCreate: boolean;
  canUpdate: boolean;
  canDelete: boolean;
  canList: boolean;
  canComment: boolean;
  canApprove: boolean;
  canReject: boolean;
  canAssign: boolean;
  canDownload: boolean;
  canUpload: boolean;
  canArchive: boolean;
  canExport: boolean;
  canShare: boolean;
}

const ALL_ACTIONS = [
  'read',
  'create',
  'update',
  'delete',
  'list',
  'comment',
  'approve',
  'reject',
  'assign',
  'download',
  'upload',
  'archive',
  'export',
  'share',
] as const;

type ActionSlug = (typeof ALL_ACTIONS)[number];

const ACTION_TO_KEY: Record<ActionSlug, keyof ResourcePermissions> = {
  read: 'canRead',
  create: 'canCreate',
  update: 'canUpdate',
  delete: 'canDelete',
  list: 'canList',
  comment: 'canComment',
  approve: 'canApprove',
  reject: 'canReject',
  assign: 'canAssign',
  download: 'canDownload',
  upload: 'canUpload',
  archive: 'canArchive',
  export: 'canExport',
  share: 'canShare',
};

@Injectable()
export class PermissionResolverService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Returns true if the bundle grants the given (resource, action).
   * Bundle with slug super_admin (or name SUPER_ADMIN) is assumed to allow all.
   */
  async bundleAllows(
    bundleId: string,
    resourceSlug: string,
    actionSlug: string,
  ): Promise<boolean> {
    const bundle = await this.prisma.client.authorityBundle.findUnique({
      where: { id: bundleId },
      select: { name: true, slug: true },
    });
    const isSuperAdmin =
      bundle?.slug === 'super_admin' || bundle?.name === 'SUPER_ADMIN';
    if (isSuperAdmin) return true;

    const perm = await this.prisma.client.authorityPermission.findUnique({
      where: {
        authorityBundleId_resourceSlug_actionSlug: {
          authorityBundleId: bundleId,
          resourceSlug,
          actionSlug,
        },
      },
    });
    return !!perm;
  }

  /**
   * Returns the set of action slugs the user is granted via global custom roles
   * for the given resource slug. (Workspace/project role tables are extension points — add when you wire those domains.)
   */
  async getUserRbacActions(
    userId: string,
    resourceSlug: string,
    _options?: { workspaceId?: string; projectId?: string },
  ): Promise<Set<string>> {
    void _options;
    const granted = new Set<string>();

    const userRoles = await this.prisma.client.userCustomRole.findMany({
      where: { userId },
      include: {
        customRole: {
          include: {
            permissions: {
              where: { permissionResource: { slug: resourceSlug } },
              include: { permissionAction: true },
            },
          },
        },
      },
    });
    for (const ucr of userRoles) {
      for (const rp of ucr.customRole.permissions) {
        granted.add(rp.permissionAction.slug);
      }
    }

    return granted;
  }

  /**
   * True when the route targets the same user as the caller (by primary id or referenceId).
   */
  private async isUserSelfTarget(
    userId: string,
    idOrRef: string,
  ): Promise<boolean> {
    if (idOrRef === userId) return true;
    const row = await this.prisma.client.user.findFirst({
      where: { OR: [{ id: idOrRef }, { referenceId: idOrRef }] },
      select: { id: true },
    });
    return row?.id === userId;
  }

  /**
   * Lets any authenticated user read/update their own user row without `system:users`
   * on their authority bundle. Listing all users and deleting users still require bundle grants.
   */
  private selfSystemUsersActionAllowed(actionSlug: string): boolean {
    if (actionSlug === 'delete' || actionSlug === 'list') return false;
    return true;
  }

  /**
   * Checks whether the user can perform `actionSlug` on `resourceSlug`.
   *
   * Authority-bundle flow:
   * 1. Capability: user's AuthorityBundle must grant (resourceSlug, actionSlug).
   * 2. Scope: GLOBAL → allow. WORKSPACE / PROJECT → allow list-style routes (no scoped id in context);
   *    when workspaceId or projectId is present, deny until you add workspace/project domains (extension point).
   */
  async checkAccess(
    userId: string,
    _userSystemRole: string,
    resourceSlug: string,
    actionSlug: string,
    resourceContext: {
      id?: string;
      ownerId?: string;
      workspaceId?: string;
      projectId?: string;
      [key: string]: unknown;
    } = {},
  ): Promise<boolean> {
    if (resourceSlug === 'system:users') {
      const rawId = resourceContext.id;
      if (typeof rawId === 'string' && rawId.length > 0) {
        const isSelf = await this.isUserSelfTarget(userId, rawId);
        if (isSelf && this.selfSystemUsersActionAllowed(actionSlug)) {
          return true;
        }
      }
    }

    const user = await this.prisma.client.user.findUnique({
      where: { id: userId },
      select: {
        authorityBundleId: true,
        authorityBundle: { select: { scopeType: true } },
      },
    });

    if (!user?.authorityBundleId || !user.authorityBundle) {
      return false;
    }

    const allowed = await this.bundleAllows(
      user.authorityBundleId,
      resourceSlug,
      actionSlug,
    );
    if (!allowed) return false;

    const scopeType = user.authorityBundle.scopeType;

    if (scopeType === AuthorityBundleScope.GLOBAL) {
      return true;
    }

    if (scopeType === AuthorityBundleScope.WORKSPACE) {
      const resourceWorkspaceId = resourceContext.workspaceId as
        | string
        | undefined;
      if (!resourceWorkspaceId) return true;
      return false;
    }

    if (scopeType === AuthorityBundleScope.PROJECT) {
      const projectId = (resourceContext.projectId ?? resourceContext.id) as
        | string
        | undefined;
      if (!projectId) return true;
      return false;
    }

    return false;
  }

  /**
   * Builds the full permissions object for a user on a given resource from their AuthorityBundle.
   * Scope is not applied here; it is enforced at checkAccess time.
   */
  async buildPermissionsObject(
    userId: string,
    _userSystemRole: string,
    resourceSlug: string,
    _resourceContext: {
      id?: string;
      ownerId?: string;
      [key: string]: unknown;
    } = {},
  ): Promise<ResourcePermissions> {
    void _resourceContext;
    const user = await this.prisma.client.user.findUnique({
      where: { id: userId },
      select: { authorityBundleId: true },
    });
    if (!user?.authorityBundleId) return this.allFalse();

    const bundle = await this.prisma.client.authorityBundle.findUnique({
      where: { id: user.authorityBundleId },
      select: { name: true, slug: true },
    });
    const isSuperAdmin =
      bundle?.slug === 'super_admin' || bundle?.name === 'SUPER_ADMIN';
    const actionSlugs = new Set(
      isSuperAdmin
        ? ALL_ACTIONS
        : (
            await this.prisma.client.authorityPermission.findMany({
              where: {
                authorityBundleId: user.authorityBundleId,
                resourceSlug,
              },
              select: { actionSlug: true },
            })
          ).map((p) => p.actionSlug),
    );

    const result = this.allFalse();
    for (const actionSlug of ALL_ACTIONS) {
      const key = ACTION_TO_KEY[actionSlug as ActionSlug];
      if (key) result[key] = actionSlugs.has(actionSlug);
    }
    return result;
  }

  /**
   * Returns permissions for all resources the user's AuthorityBundle covers,
   * or for a specific resource slug if provided.
   * When scope is 'frontend' or 'ui', only resources with scope 'ui' or 'both' are returned.
   */
  async getMyPermissions(
    userId: string,
    userSystemRole: string,
    resourceSlug?: string,
    scope?: PermissionResponseScope,
    _options?: { workspaceId?: string; projectId?: string },
  ): Promise<
    Array<{ resource: string; permissions: Record<string, boolean> }>
  > {
    void _options;
    const isFrontendScope = scope === 'frontend' || scope === 'ui';
    const scopeFilter = isFrontendScope
      ? { scope: { in: [PermissionScope.ui, PermissionScope.both] } }
      : undefined;

    const user = await this.prisma.client.user.findUnique({
      where: { id: userId },
      select: { authorityBundleId: true },
    });
    if (!user?.authorityBundleId) return [];

    const bundle = await this.prisma.client.authorityBundle.findUnique({
      where: { id: user.authorityBundleId },
      select: { name: true, slug: true },
    });
    const isSuperAdmin =
      bundle?.slug === 'super_admin' || bundle?.name === 'SUPER_ADMIN';

    let resourceSlugs: string[];

    if (resourceSlug) {
      const resource = await this.prisma.client.permissionResource.findUnique({
        where: { slug: resourceSlug },
        select: { slug: true, scope: true },
      });
      if (!resource) return [];
      if (isFrontendScope && resource.scope === PermissionScope.api) return [];
      resourceSlugs = [resource.slug];
    } else if (isSuperAdmin) {
      resourceSlugs = (
        await this.prisma.client.permissionResource.findMany({
          where: scopeFilter,
          select: { slug: true },
        })
      ).map((r) => r.slug);
    } else {
      const perms = await this.prisma.client.authorityPermission.findMany({
        where: { authorityBundleId: user.authorityBundleId },
        select: { resourceSlug: true },
        distinct: ['resourceSlug'],
      });
      resourceSlugs = perms.map((p) => p.resourceSlug);
      if (isFrontendScope) {
        const resourceScopes =
          await this.prisma.client.permissionResource.findMany({
            where: { slug: { in: resourceSlugs } },
            select: { slug: true, scope: true },
          });
        const allowedSlugs = new Set(
          resourceScopes
            .filter(
              (r) =>
                r.scope === PermissionScope.ui ||
                r.scope === PermissionScope.both,
            )
            .map((r) => r.slug),
        );
        resourceSlugs = resourceSlugs.filter((s) => allowedSlugs.has(s));
      }
    }

    const results: Array<{
      resource: string;
      permissions: Record<string, boolean>;
    }> = [];

    for (const slug of resourceSlugs) {
      const perms = await this.buildPermissionsObject(
        userId,
        userSystemRole,
        slug,
        {},
      );
      results.push({
        resource: slug,
        permissions: perms as unknown as Record<string, boolean>,
      });
    }

    return results;
  }

  private allTrue(): ResourcePermissions {
    return {
      canRead: true,
      canCreate: true,
      canUpdate: true,
      canDelete: true,
      canList: true,
      canComment: true,
      canApprove: true,
      canReject: true,
      canAssign: true,
      canDownload: true,
      canUpload: true,
      canArchive: true,
      canExport: true,
      canShare: true,
    };
  }

  private allFalse(): ResourcePermissions {
    return {
      canRead: false,
      canCreate: false,
      canUpdate: false,
      canDelete: false,
      canList: false,
      canComment: false,
      canApprove: false,
      canReject: false,
      canAssign: false,
      canDownload: false,
      canUpload: false,
      canArchive: false,
      canExport: false,
      canShare: false,
    };
  }

  private allTrueAsRecord(): Record<string, boolean> {
    return this.allTrue() as unknown as Record<string, boolean>;
  }
}
