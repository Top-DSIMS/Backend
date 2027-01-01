import { Injectable } from '@nestjs/common';
import { UserStatus } from '../../prisma/generated/client';
import { PrismaService } from '../prisma/prisma.service';
import type { AuthSession, SessionPermissionsMap } from './auth.service';

@Injectable()
export class AuthUserLoaderService {
  constructor(private readonly prisma: PrismaService) {}

  async getAuthUserById(userId: string): Promise<AuthSession['user'] | null> {
    const user = await this.prisma.client.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        name: true,
        email: true,
        isEmailVerified: true,
        avatar: true,
        referenceId: true,
        role: true,
        status: true,
        deletedAt: true,
        onboardingCompleted: true,
        createdAt: true,
        updatedAt: true,
        authorityBundleId: true,
        authorityBundle: {
          select: { id: true, name: true, slug: true, scopeType: true },
        },
        traineeProfile: { select: { id: true } },
      },
    });
    // Deactivated accounts keep their session rows; treat them as signed out.
    if (!user || user.deletedAt || user.status !== UserStatus.ACTIVE) {
      return null;
    }

    const permissions = await this.buildPermissionsMap(
      user.authorityBundleId,
      user.authorityBundle?.slug ?? user.authorityBundle?.name,
    );

    return {
      id: user.id,
      name: user.name,
      email: user.email,
      emailVerified: user.isEmailVerified,
      image: user.avatar ?? null,
      referenceId: user.referenceId ?? null,
      role: user.role,
      onboardingCompleted: user.onboardingCompleted,
      hasTraineeProfile: Boolean(user.traineeProfile),
      authorityBundle: user.authorityBundle
        ? {
            id: user.authorityBundle.id,
            name: user.authorityBundle.name,
            slug: user.authorityBundle.slug ?? null,
            scopeType: user.authorityBundle.scopeType,
          }
        : null,
      permissions,
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
    };
  }

  private async buildPermissionsMap(
    bundleId: string | null,
    bundleSlugOrName: string | undefined,
  ): Promise<SessionPermissionsMap> {
    if (!bundleId) return {};

    const isSuperAdmin =
      bundleSlugOrName === 'super_admin' || bundleSlugOrName === 'SUPER_ADMIN';
    if (isSuperAdmin) {
      const actions = await this.prisma.client.permissionAction.findMany({
        select: { slug: true },
      });
      const actionSlugs = actions.map((a) => a.slug);
      const resources = await this.prisma.client.permissionResource.findMany({
        select: { slug: true },
      });
      const map: SessionPermissionsMap = {};
      for (const r of resources) {
        map[r.slug] = [...actionSlugs];
      }
      return map;
    }

    const perms = await this.prisma.client.authorityPermission.findMany({
      where: { authorityBundleId: bundleId },
      select: { resourceSlug: true, actionSlug: true },
    });
    const map: SessionPermissionsMap = {};
    for (const p of perms) {
      if (!map[p.resourceSlug]) map[p.resourceSlug] = [];
      map[p.resourceSlug].push(p.actionSlug);
    }
    return map;
  }
}
