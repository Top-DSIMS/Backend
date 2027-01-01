import { Injectable, NotFoundException } from '@nestjs/common';
import type { Prisma } from '../../../prisma/generated/client';
import { PrismaService } from '../../prisma/prisma.service';
import {
  ListBranchesQueryDto,
  ListYardsQueryDto,
} from './dto/list-branches-query.dto';

const YARD_SELECT = {
  id: true,
  referenceId: true,
  branchId: true,
  name: true,
  address: true,
  capacity: true,
  latitude: true,
  longitude: true,
  geofenceRadiusM: true,
  isActive: true,
} satisfies Prisma.YardSelect;

const BRANCH_SELECT = {
  id: true,
  referenceId: true,
  name: true,
  code: true,
  address: true,
  phone: true,
  email: true,
  isActive: true,
} satisfies Prisma.BranchSelect;

@Injectable()
export class OrganizationService {
  constructor(private readonly prisma: PrismaService) {}

  async listBranches(query: ListBranchesQueryDto) {
    const limit = Math.min(query.limit ?? 20, 100);
    const offset = query.offset ?? 0;
    const search = query.search?.trim();
    const where: Prisma.BranchWhereInput = {
      deletedAt: null,
      isActive: query.isActive,
      ...(search
        ? {
            OR: [
              { name: { contains: search, mode: 'insensitive' } },
              { code: { contains: search, mode: 'insensitive' } },
            ],
          }
        : {}),
    };
    const [data, total] = await Promise.all([
      this.prisma.client.branch.findMany({
        where,
        select: BRANCH_SELECT,
        orderBy: { name: 'asc' },
        take: limit,
        skip: offset,
      }),
      this.prisma.client.branch.count({ where }),
    ]);
    return { data, total, limit, offset };
  }

  async getBranch(id: string) {
    const branch = await this.prisma.client.branch.findFirst({
      where: { id, deletedAt: null },
      select: {
        ...BRANCH_SELECT,
        yards: {
          where: { deletedAt: null },
          select: YARD_SELECT,
          orderBy: { name: 'asc' },
        },
      },
    });
    if (!branch) throw new NotFoundException(`Branch ${id} not found`);
    return branch;
  }

  async listYards(query: ListYardsQueryDto) {
    const limit = Math.min(query.limit ?? 20, 100);
    const offset = query.offset ?? 0;
    const search = query.search?.trim();
    const where: Prisma.YardWhereInput = {
      deletedAt: null,
      branchId: query.branchId,
      isActive: query.isActive,
      branch: { deletedAt: null },
      ...(search ? { name: { contains: search, mode: 'insensitive' } } : {}),
    };
    const [data, total] = await Promise.all([
      this.prisma.client.yard.findMany({
        where,
        select: {
          ...YARD_SELECT,
          branch: { select: { id: true, name: true, code: true } },
        },
        orderBy: { name: 'asc' },
        take: limit,
        skip: offset,
      }),
      this.prisma.client.yard.count({ where }),
    ]);
    return { data, total, limit, offset };
  }
}
