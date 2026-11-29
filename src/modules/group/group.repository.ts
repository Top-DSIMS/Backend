import { Injectable } from '@nestjs/common';
import { buildOrderBy, type SortOrder } from '../../common/dto/pagination.dto';
import { PrismaService } from '../../prisma/prisma.service';

const GROUP_SORT_FIELDS = ['name', 'createdAt', 'updatedAt'] as const;

@Injectable()
export class GroupRepository {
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
      where.OR = [
        { name: { contains: term, mode: 'insensitive' } },
        { description: { contains: term, mode: 'insensitive' } },
      ];
    }
    const limit = opts?.limit ?? 20;
    const offset = opts?.offset ?? 0;
    const orderBy = buildOrderBy(
      opts?.sortBy,
      opts?.sortOrder,
      GROUP_SORT_FIELDS,
      'name',
    );
    const [data, total] = await Promise.all([
      this.prisma.client.group.findMany({
        where,
        take: limit,
        skip: offset,
        orderBy,
      }),
      this.prisma.client.group.count({ where }),
    ]);
    return { data, total };
  }

  findById(id: string) {
    return this.prisma.client.group.findUnique({
      where: { id },
      include: {
        users: {
          select: {
            userId: true,
            createdAt: true,
          },
        },
      },
    });
  }

  create(data: { name: string; description?: string }) {
    return this.prisma.client.group.create({ data });
  }

  update(id: string, data: { name?: string; description?: string }) {
    return this.prisma.client.group.update({
      where: { id },
      data: data as any,
    });
  }

  delete(id: string) {
    return this.prisma.client.group.delete({ where: { id } });
  }

  addMember(groupId: string, userId: string) {
    return this.prisma.client.userGroup.create({
      data: { groupId, userId },
    });
  }

  removeMember(groupId: string, userId: string) {
    return this.prisma.client.userGroup.delete({
      where: { userId_groupId: { userId, groupId } },
    });
  }

  findMember(groupId: string, userId: string) {
    return this.prisma.client.userGroup.findUnique({
      where: { userId_groupId: { userId, groupId } },
    });
  }
}
