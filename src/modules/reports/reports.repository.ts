import { Injectable } from '@nestjs/common';
import type {
  Prisma,
  ReportRunStatus,
  ReportType,
} from '../../../prisma/generated/client';
import { PrismaService } from '../../prisma/prisma.service';

const requestedByInclude = {
  requestedBy: {
    select: { id: true, firstName: true, lastName: true, email: true },
  },
} as const satisfies Prisma.ReportRunInclude;

export type ReportRunFilters = {
  limit: number;
  offset: number;
  reportType?: ReportType;
  status?: ReportRunStatus;
};

export type ReportScheduleFilters = {
  limit: number;
  offset: number;
  reportType?: ReportType;
  isActive?: boolean;
};

@Injectable()
export class ReportsRepository {
  constructor(private readonly prisma: PrismaService) {}

  createRun(data: Prisma.ReportRunUncheckedCreateInput) {
    return this.prisma.client.reportRun.create({ data });
  }

  findRunById(id: string) {
    return this.prisma.client.reportRun.findUnique({
      where: { id },
      include: requestedByInclude,
    });
  }

  async findRuns(filters: ReportRunFilters) {
    const where: Prisma.ReportRunWhereInput = {};
    if (filters.reportType) where.reportType = filters.reportType;
    if (filters.status) where.status = filters.status;

    const [data, total] = await Promise.all([
      this.prisma.client.reportRun.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        take: filters.limit,
        skip: filters.offset,
        include: requestedByInclude,
      }),
      this.prisma.client.reportRun.count({ where }),
    ]);
    return { data, total };
  }

  createSchedule(data: Prisma.ReportScheduleUncheckedCreateInput) {
    return this.prisma.client.reportSchedule.create({ data });
  }

  findScheduleById(id: string) {
    return this.prisma.client.reportSchedule.findUnique({ where: { id } });
  }

  async findSchedules(filters: ReportScheduleFilters) {
    const where: Prisma.ReportScheduleWhereInput = {};
    if (filters.reportType) where.reportType = filters.reportType;
    if (filters.isActive !== undefined) where.isActive = filters.isActive;

    const [data, total] = await Promise.all([
      this.prisma.client.reportSchedule.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        take: filters.limit,
        skip: filters.offset,
      }),
      this.prisma.client.reportSchedule.count({ where }),
    ]);
    return { data, total };
  }

  updateSchedule(id: string, data: Prisma.ReportScheduleUncheckedUpdateInput) {
    return this.prisma.client.reportSchedule.update({ where: { id }, data });
  }

  deleteSchedule(id: string) {
    return this.prisma.client.reportSchedule.delete({ where: { id } });
  }
}
