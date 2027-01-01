import { Injectable } from '@nestjs/common';
import { buildOrderBy, type SortOrder } from '../../common/dto/pagination.dto';
import { isUuid } from '../../common/utils/uuid.util';
import { SystemRole } from './dto/admin-update-role.dto';
import { PrismaService } from '../../prisma/prisma.service';

const ADMIN_SORT_FIELDS = ['createdAt', 'updatedAt'] as const;

@Injectable()
export class AdminRepository {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(opts?: {
    search?: string;
    limit?: number;
    offset?: number;
    sortBy?: string;
    sortOrder?: SortOrder;
  }) {
    const where: any = {};
    if (opts?.search?.trim()) {
      const term = opts.search.trim();
      where.user = {
        OR: [
          { name: { contains: term, mode: 'insensitive' } },
          { email: { contains: term, mode: 'insensitive' } },
          { referenceId: { contains: term, mode: 'insensitive' } },
        ],
      };
    }
    const limit = opts?.limit ?? 20;
    const offset = opts?.offset ?? 0;
    const orderBy = buildOrderBy(
      opts?.sortBy,
      opts?.sortOrder,
      ADMIN_SORT_FIELDS,
      'createdAt',
    );
    const [data, total] = await Promise.all([
      this.prisma.client.admin.findMany({
        where,
        take: limit,
        skip: offset,
        orderBy,
        include: { user: true },
      }),
      this.prisma.client.admin.count({ where }),
    ]);
    return { data, total };
  }

  findById(id: string) {
    return this.prisma.client.admin.findUnique({ where: { id } });
  }

  findByIdOrReferenceId(idOrRef: string) {
    return isUuid(idOrRef)
      ? this.prisma.client.admin.findUnique({ where: { id: idOrRef } })
      : this.prisma.client.admin.findUnique({
          where: { referenceId: idOrRef },
        });
  }

  findByUserId(userId: string) {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    return (this.prisma.client.admin as any).findFirst({ where: { userId } });
  }

  create(data: {
    userId: string;
    isSuperAdmin?: boolean;
    referenceId: string;
  }) {
    return this.prisma.client.admin.create({ data });
  }

  update(id: string, data: { isSuperAdmin?: boolean }) {
    return this.prisma.client.admin.update({ where: { id }, data });
  }

  delete(id: string) {
    return this.prisma.client.admin.delete({ where: { id } });
  }

  verifyUserEmail(userId: string) {
    return this.prisma.client.user.update({
      where: { id: userId },
      data: { isEmailVerified: true },
      select: {
        id: true,
        email: true,
        name: true,
        isEmailVerified: true,
        updatedAt: true,
      },
    });
  }

  findUserById(userId: string) {
    return this.prisma.client.user.findUnique({
      where: { id: userId },
      select: { id: true },
    });
  }

  /** Turns a new account (created as a student) into staff with the given role. */
  grantStaffRole(userId: string, role: SystemRole, authorityBundleId: string) {
    return this.prisma.client.user.update({
      where: { id: userId },
      data: { role, authorityBundleId },
      select: { id: true },
    });
  }

  findBundleBySlug(slug: string) {
    return this.prisma.client.authorityBundle.findUnique({
      where: { slug },
      select: { id: true },
    });
  }

  updateUserRole(userId: string, role: string) {
    return this.prisma.client.user.update({
      where: { id: userId },
      data: { role: role as any },
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        updatedAt: true,
      },
    });
  }

  restoreUser(userId: string) {
    return this.prisma.client.user.update({
      where: { id: userId },
      data: { deletedAt: null },
      select: {
        id: true,
        email: true,
        name: true,
        deletedAt: true,
        updatedAt: true,
      },
    });
  }
}
