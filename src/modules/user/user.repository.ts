import { Injectable } from '@nestjs/common';
import { buildOrderBy, type SortOrder } from '../../common/dto/pagination.dto';
import { UserAvailabilityStatus as PrismaUserAvailabilityStatus } from '../../../prisma/generated/client';
import { PrismaService } from '../../prisma/prisma.service';

/** Never returned by user endpoints: credential hash and device push token. */
const SENSITIVE_USER_FIELDS = { password: true, fcmToken: true } as const;

const USER_SORT_FIELDS = ['name', 'email', 'createdAt', 'updatedAt'] as const;

@Injectable()
export class UserRepository {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(opts?: {
    search?: string;
    limit?: number;
    offset?: number;
    sortBy?: string;
    sortOrder?: SortOrder;
  }) {
    type FindManyArgs = NonNullable<
      Parameters<PrismaService['client']['user']['findMany']>[0]
    >;
    const where: NonNullable<FindManyArgs['where']> = {
      deletedAt: null,
    };
    if (opts?.search?.trim()) {
      const term = opts.search.trim();
      where.OR = [
        { name: { contains: term, mode: 'insensitive' } },
        { email: { contains: term, mode: 'insensitive' } },
        { phoneNumber: { contains: term, mode: 'insensitive' } },
        { firstName: { contains: term, mode: 'insensitive' } },
        { lastName: { contains: term, mode: 'insensitive' } },
        { referenceId: { contains: term, mode: 'insensitive' } },
      ];
    }
    const limit = opts?.limit ?? 20;
    const offset = opts?.offset ?? 0;
    const orderBy = buildOrderBy(
      opts?.sortBy,
      opts?.sortOrder,
      USER_SORT_FIELDS,
      'createdAt',
    );
    const [data, total] = await Promise.all([
      this.prisma.client.user.findMany({
        where,
        take: limit,
        skip: offset,
        orderBy,
        omit: SENSITIVE_USER_FIELDS,
        include: {
          authorityBundle: { select: { name: true, slug: true } },
          customRoles: {
            include: { customRole: true },
          },
        },
      }),
      this.prisma.client.user.count({ where }),
    ]);
    return { data, total };
  }

  findById(id: string) {
    return this.prisma.client.user.findUnique({
      where: { id },
      omit: SENSITIVE_USER_FIELDS,
      include: {
        customRoles: {
          include: { customRole: true },
        },
      },
    });
  }

  findByIdOrReferenceId(idOrRef: string) {
    // User ids are either Better Auth ids or UUIDs, so the shape of the value
    // cannot tell an id apart from a referenceId — let the database decide.
    return this.prisma.client.user.findFirst({
      where: { OR: [{ id: idOrRef }, { referenceId: idOrRef }] },
      omit: SENSITIVE_USER_FIELDS,
      include: {
        customRoles: {
          include: { customRole: true },
        },
      },
    });
  }

  findMeById(id: string) {
    return this.prisma.client.user.findUnique({
      where: { id },
      omit: SENSITIVE_USER_FIELDS,
      include: {
        preferences: true,
        customRoles: {
          include: {
            customRole: {
              include: {
                permissions: {
                  include: {
                    permissionResource: true,
                    permissionAction: true,
                  },
                },
              },
            },
          },
        },
      },
    });
  }

  findByEmail(email: string) {
    return this.prisma.client.user.findUnique({
      where: { email },
    });
  }

  update(
    id: string,
    data: {
      name?: string;
      firstName?: string;
      lastName?: string;
      avatar?: string;
      phoneNumber?: string;
    },
  ) {
    return this.prisma.client.user.update({
      where: { id },
      data,
      omit: SENSITIVE_USER_FIELDS,
    });
  }

  softDelete(id: string) {
    return this.prisma.client.user.update({
      where: { id },
      data: { deletedAt: new Date() },
      omit: SENSITIVE_USER_FIELDS,
    });
  }

  /**
   * Maps API availability status (e.g. AWAY, BUSY) to Prisma UserAvailabilityStatus.
   * API enum: ACTIVE, BUSY, AWAY, DO_NOT_DISTURB, OFFLINE.
   * Prisma enum: ACTIVE, IN_FIELD, IN_MEETING, OUT_OF_OFFICE, OFFLINE.
   */
  private mapAvailabilityStatusToPrisma(
    value: string,
  ): PrismaUserAvailabilityStatus {
    const map: Record<string, PrismaUserAvailabilityStatus> = {
      ACTIVE: PrismaUserAvailabilityStatus.ACTIVE,
      BUSY: PrismaUserAvailabilityStatus.IN_MEETING,
      AWAY: PrismaUserAvailabilityStatus.OUT_OF_OFFICE,
      DO_NOT_DISTURB: PrismaUserAvailabilityStatus.OUT_OF_OFFICE,
      OFFLINE: PrismaUserAvailabilityStatus.OFFLINE,
      IN_FIELD: PrismaUserAvailabilityStatus.IN_FIELD,
      IN_MEETING: PrismaUserAvailabilityStatus.IN_MEETING,
      OUT_OF_OFFICE: PrismaUserAvailabilityStatus.OUT_OF_OFFICE,
    };
    return map[value] ?? PrismaUserAvailabilityStatus.ACTIVE;
  }

  updateStatus(
    id: string,
    data: {
      status?: string;
      availabilityStatus?: string;
      availabilityNote?: string;
    },
  ) {
    const updateData: Record<string, unknown> = {};
    if (data.status !== undefined) updateData.status = data.status;
    if (data.availabilityNote !== undefined)
      updateData.availabilityNote = data.availabilityNote;
    if (data.availabilityStatus !== undefined) {
      updateData.availabilityStatus = this.mapAvailabilityStatusToPrisma(
        data.availabilityStatus,
      );
    }
    return this.prisma.client.user.update({
      where: { id },
      data: updateData as Parameters<
        typeof this.prisma.client.user.update
      >[0]['data'],
      omit: SENSITIVE_USER_FIELDS,
    });
  }

  // ── Preferences ───────────────────────────────────────────────────────────

  getPreferences(userId: string) {
    return this.prisma.client.userPreferences.findUnique({ where: { userId } });
  }

  upsertPreferences(
    userId: string,
    data: { theme?: string; fontSize?: number; language?: string },
  ) {
    return this.prisma.client.userPreferences.upsert({
      where: { userId },
      create: { userId, ...data },
      update: data as any,
    });
  }

  // ── Address ───────────────────────────────────────────────────────────────

  getAddress(userId: string) {
    return this.prisma.client.address.findUnique({ where: { userId } });
  }

  upsertAddress(
    userId: string,
    data: {
      street: string;
      city?: string;
      state?: string;
      country: string;
      postalCode?: string;
    },
  ) {
    return this.prisma.client.address.upsert({
      where: { userId },
      create: { userId, ...data },
      update: data as any,
    });
  }

  // ── Security / 2FA ────────────────────────────────────────────────────────

  getSecurity(userId: string) {
    return this.prisma.client.security.findUnique({ where: { userId } });
  }

  upsertSecurity(
    userId: string,
    data: {
      twoFactorEnabled?: boolean;
      twoFactorSecret?: string;
      backupCodes?: string[];
      isCodeVerified?: boolean;
    },
  ) {
    return this.prisma.client.security.upsert({
      where: { userId },
      create: { userId, ...data } as any,
      update: data as any,
    });
  }

  // ── Groups ────────────────────────────────────────────────────────────────

  getGroups(userId: string) {
    return this.prisma.client.userGroup.findMany({
      where: { userId },
      include: { group: true },
    });
  }

  // ── Custom Roles ──────────────────────────────────────────────────────────

  getRoles(userId: string) {
    return this.prisma.client.userCustomRole.findMany({
      where: { userId },
      include: { customRole: true },
    });
  }

  // ── Audit Logs ────────────────────────────────────────────────────────────

  getAuditLogs(userId: string) {
    return this.prisma.client.auditLog.findMany({
      where: { actorUserId: userId },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
  }

  // ── FCM Token ─────────────────────────────────────────────────────────────

  updateFcmToken(userId: string, fcmToken: string) {
    return this.prisma.client.user.update({
      where: { id: userId },
      data: { fcmToken },
      select: { id: true, fcmToken: true },
    });
  }
}
