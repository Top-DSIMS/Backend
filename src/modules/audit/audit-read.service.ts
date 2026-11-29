import { Injectable, NotFoundException } from '@nestjs/common';
import { AuditActionType } from '../../../prisma/generated/enums';
import { buildOrderBy, type SortOrder } from '../../common/dto/pagination.dto';
import { PrismaService } from '../../prisma/prisma.service';
import { paginatedResponse } from '../../utils/paginate';

const DEFAULT_LIMIT = 50;
const MAX_LIMIT = 200;

const AUDIT_SORT_FIELDS = [
  'createdAt',
  'action',
  'entityType',
  'actorUserId',
  'ip',
] as const;
const VALID_ACTIONS = new Set<string>(Object.values(AuditActionType));

function parseDate(value: string | undefined): Date | undefined {
  if (value == null || value === '') return undefined;
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? undefined : d;
}

function parseCommaList(value: string | undefined): string[] | undefined {
  if (value == null || value.trim() === '') return undefined;
  return value
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
}

export interface AuditLogFilters {
  actorUserId?: string;
  actorUserIds?: string;
  entityType?: string;
  entityId?: string;
  action?: string;
  actionIn?: string;
  actionNotIn?: string;
  messageContains?: string;
  from?: string;
  to?: string;
  ip?: string;
  ipContains?: string;
  workspaceId?: string;
  projectId?: string;
  ids?: string;
  limit?: number;
  offset?: number;
  sortBy?: string;
  sortOrder?: SortOrder;
}

@Injectable()
export class AuditReadService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(filters: AuditLogFilters) {
    const limit = Math.min(
      Math.max(1, Number(filters.limit) || DEFAULT_LIMIT),
      MAX_LIMIT,
    );
    const offset = Math.max(0, Number(filters.offset) || 0);

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const where: any = {};
    const actorIds = parseCommaList(filters.actorUserIds);
    if (actorIds?.length)
      where.actorUserId =
        actorIds.length === 1 ? actorIds[0] : { in: actorIds };
    else if (filters.actorUserId?.trim())
      where.actorUserId = filters.actorUserId.trim();
    if (filters.entityType?.trim())
      where.entityType = filters.entityType.trim();
    if (filters.entityId?.trim()) where.entityId = filters.entityId.trim();
    const actionNotIn = parseCommaList(filters.actionNotIn)?.filter((a) =>
      VALID_ACTIONS.has(a),
    );
    if (actionNotIn?.length) where.action = { notIn: actionNotIn };
    else {
      const actionIn = parseCommaList(filters.actionIn)?.filter((a) =>
        VALID_ACTIONS.has(a),
      );
      if (actionIn?.length)
        where.action = actionIn.length === 1 ? actionIn[0] : { in: actionIn };
      else if (
        filters.action?.trim() &&
        VALID_ACTIONS.has(filters.action.trim())
      )
        where.action = filters.action.trim();
    }
    if (filters.ipContains?.trim()) {
      where.ip = { contains: filters.ipContains.trim(), mode: 'insensitive' };
    } else if (filters.ip?.trim()) where.ip = filters.ip.trim();
    const ids = parseCommaList(filters.ids);
    if (ids?.length) where.id = ids.length === 1 ? ids[0] : { in: ids };
    const metaConditions: Array<{ path: string[]; equals: string }> = [];
    if (filters.workspaceId?.trim())
      metaConditions.push({
        path: ['workspaceId'],
        equals: filters.workspaceId.trim(),
      });
    if (filters.projectId?.trim())
      metaConditions.push({
        path: ['projectId'],
        equals: filters.projectId.trim(),
      });
    if (metaConditions.length === 1) where.metadata = metaConditions[0];
    else if (metaConditions.length > 1)
      where.metadata = { AND: metaConditions };
    if (filters.messageContains?.trim()) {
      where.message = {
        contains: filters.messageContains.trim(),
        mode: 'insensitive',
      };
    }
    const fromDate = parseDate(filters.from);
    const toDate = parseDate(filters.to);
    if (fromDate ?? toDate) {
      where.createdAt = {
        ...(fromDate ? { gte: fromDate } : {}),
        ...(toDate ? { lte: toDate } : {}),
      };
    }

    const orderBy = buildOrderBy(
      filters.sortBy,
      filters.sortOrder,
      AUDIT_SORT_FIELDS,
      'createdAt',
    );
    const [data, total] = await Promise.all([
      this.prisma.client.auditLog.findMany({
        where,
        orderBy,
        take: limit,
        skip: offset,
      }),
      this.prisma.client.auditLog.count({ where }),
    ]);

    return paginatedResponse(data, total, limit, offset);
  }

  async findById(id: string) {
    const log = await this.prisma.client.auditLog.findUnique({ where: { id } });
    if (!log) throw new NotFoundException(`Audit log ${id} not found`);
    return log;
  }
}
