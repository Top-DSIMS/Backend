import { Injectable } from '@nestjs/common';
import type { Prisma } from '../../../prisma/generated/client';
import { buildOrderBy, type SortOrder } from '../../common/dto/pagination.dto';
import { isUuid } from '../../common/utils/uuid.util';
import { PrismaService } from '../../prisma/prisma.service';

const APPROVAL_SORT_FIELDS = [
  'createdAt',
  'submittedAt',
  'status',
  'updatedAt',
] as const;

const approvalSelect = {
  id: true,
  referenceId: true,
  status: true,
  meta: true,
  requesterId: true,
  accepterId: true,
  entityType: true,
  entityId: true,
  submittedAt: true,
  decidedAt: true,
  rejectionComment: true,
  approvalWorkflowId: true,
  currentWorkflowStageOrder: true,
  createdAt: true,
  updatedAt: true,
  events: {
    select: {
      id: true,
      eventType: true,
      actorId: true,
      comment: true,
      denialReason: true,
      statusBefore: true,
      statusAfter: true,
      meta: true,
      createdAt: true,
    },
    orderBy: { createdAt: 'asc' as const },
  },
} as const;

@Injectable()
export class ApprovalRepository {
  constructor(private readonly prisma: PrismaService) {}

  private buildWhere(filters: {
    requesterId?: string;
    accepterId?: string;
    status?: string;
    dateFrom?: string;
    dateTo?: string;
  }) {
    const where: any = {};
    if (filters.requesterId) where.requesterId = filters.requesterId;
    if (filters.accepterId) where.accepterId = filters.accepterId;
    if (filters.status) where.status = filters.status;
    if (filters.dateFrom || filters.dateTo) {
      where.createdAt = {};
      if (filters.dateFrom) where.createdAt.gte = new Date(filters.dateFrom);
      if (filters.dateTo) where.createdAt.lte = new Date(filters.dateTo);
    }
    return where;
  }

  findAll(
    filters: {
      requesterId?: string;
      accepterId?: string;
      status?: string;
      dateFrom?: string;
      dateTo?: string;
      sortBy?: string;
      sortOrder?: SortOrder;
    },
    limit: number,
    offset: number,
  ) {
    const where = this.buildWhere(filters);
    const orderBy = buildOrderBy(
      filters.sortBy,
      filters.sortOrder,
      APPROVAL_SORT_FIELDS,
      'createdAt',
    );
    return this.prisma.client.approvalRequest.findMany({
      where,
      select: approvalSelect,
      orderBy,
      take: limit,
      skip: offset,
    });
  }

  countAll(filters: {
    requesterId?: string;
    accepterId?: string;
    status?: string;
    dateFrom?: string;
    dateTo?: string;
  }) {
    return this.prisma.client.approvalRequest.count({
      where: this.buildWhere(filters),
    });
  }

  findById(id: string) {
    return this.prisma.client.approvalRequest.findUnique({
      where: { id },
      select: approvalSelect,
    });
  }

  findByIdOrReferenceId(idOrRef: string) {
    return isUuid(idOrRef)
      ? this.prisma.client.approvalRequest.findUnique({
          where: { id: idOrRef },
          select: approvalSelect,
        })
      : this.prisma.client.approvalRequest.findUnique({
          where: { referenceId: idOrRef },
          select: approvalSelect,
        });
  }

  create(data: Prisma.ApprovalRequestUncheckedCreateInput) {
    return this.prisma.client.approvalRequest.create({
      data,
      select: approvalSelect,
    });
  }

  update(id: string, data: Prisma.ApprovalRequestUncheckedUpdateInput) {
    return this.prisma.client.approvalRequest.update({
      where: { id },
      data,
      select: approvalSelect,
    });
  }

  createEvent(data: Prisma.ApprovalRequestEventUncheckedCreateInput) {
    return this.prisma.client.approvalRequestEvent.create({
      data,
    });
  }

  /**
   * Runs update and createEvent in a single transaction so both succeed or both roll back.
   * eventData can include statusBefore, statusAfter, denialReason, meta for timeline clarity.
   */
  async updateAndCreateEvent(
    id: string,
    updateData: Prisma.ApprovalRequestUncheckedUpdateInput,
    eventData: Omit<
      Prisma.ApprovalRequestEventUncheckedCreateInput,
      'approvalRequestId'
    >,
  ) {
    return this.prisma.client.$transaction(async (tx) => {
      const updated = await tx.approvalRequest.update({
        where: { id },
        data: updateData,
        select: approvalSelect,
      });
      await tx.approvalRequestEvent.create({
        data: {
          ...eventData,
          approvalRequestId: id,
        } as Prisma.ApprovalRequestEventUncheckedCreateInput,
      });
      return updated;
    });
  }

  /** Get approval request timeline: events ordered by createdAt asc. */
  findTimeline(approvalRequestId: string) {
    return this.prisma.client.approvalRequestEvent.findMany({
      where: { approvalRequestId },
      orderBy: { createdAt: 'asc' },
      select: {
        id: true,
        eventType: true,
        actorId: true,
        actor: { select: { id: true, name: true, email: true } },
        comment: true,
        denialReason: true,
        statusBefore: true,
        statusAfter: true,
        meta: true,
        createdAt: true,
      },
    });
  }

  // ── Approval Workflow (multi-stage) ─────────────────────────────────────

  createWorkflow(data: {
    name: string;
    description?: string;
    scopeType: string;
    workspaceId?: string;
    createdById: string;
  }) {
    return this.prisma.client.approvalWorkflow.create({
      data,
      include: { stages: { orderBy: { stageOrder: 'asc' } } },
    });
  }

  findAllWorkflows(
    filters?: { workspaceId?: string; scopeType?: string },
    limit = 50,
    offset = 0,
  ) {
    const where: any = {};
    if (filters?.workspaceId) where.workspaceId = filters.workspaceId;
    if (filters?.scopeType) where.scopeType = filters.scopeType;
    return this.prisma.client.approvalWorkflow.findMany({
      where,
      take: limit,
      skip: offset,
      orderBy: { updatedAt: 'desc' },
      include: { stages: { orderBy: { stageOrder: 'asc' } } },
    });
  }

  countWorkflows(filters?: { workspaceId?: string; scopeType?: string }) {
    const where: any = {};
    if (filters?.workspaceId) where.workspaceId = filters.workspaceId;
    if (filters?.scopeType) where.scopeType = filters.scopeType;
    return this.prisma.client.approvalWorkflow.count({ where });
  }

  findWorkflowById(id: string) {
    return this.prisma.client.approvalWorkflow.findUnique({
      where: { id },
      include: { stages: { orderBy: { stageOrder: 'asc' } } },
    });
  }

  updateWorkflow(
    id: string,
    data: {
      name?: string;
      description?: string;
      scopeType?: string;
      workspaceId?: string;
    },
  ) {
    return this.prisma.client.approvalWorkflow.update({
      where: { id },
      data,
      include: { stages: { orderBy: { stageOrder: 'asc' } } },
    });
  }

  deleteWorkflow(id: string) {
    return this.prisma.client.approvalWorkflow.delete({ where: { id } });
  }

  createWorkflowStage(
    workflowId: string,
    data: {
      stageOrder: number;
      name: string;
      description?: string;
      authorityBundleId?: string;
      approverUserId?: string;
      requireAllApprovers?: boolean;
    },
  ) {
    return this.prisma.client.approvalWorkflowStage.create({
      data: { ...data, approvalWorkflowId: workflowId },
    });
  }

  updateWorkflowStage(
    stageId: string,
    data: {
      name?: string;
      description?: string;
      authorityBundleId?: string;
      approverUserId?: string;
      requireAllApprovers?: boolean;
    },
  ) {
    return this.prisma.client.approvalWorkflowStage.update({
      where: { id: stageId },
      data,
    });
  }

  deleteWorkflowStage(stageId: string) {
    return this.prisma.client.approvalWorkflowStage.delete({
      where: { id: stageId },
    });
  }

  findWorkflowStagesOrdered(workflowId: string) {
    return this.prisma.client.approvalWorkflowStage.findMany({
      where: { approvalWorkflowId: workflowId },
      orderBy: { stageOrder: 'asc' },
      include: {
        authorityBundle: true,
        approver: { select: { id: true, name: true, email: true } },
      },
    });
  }

  createStageApproval(data: {
    approvalRequestId: string;
    approvalWorkflowStageId: string;
    approvedById: string;
    comment?: string;
  }) {
    return this.prisma.client.approvalRequestStageApproval.create({
      data,
    });
  }

  findStageApprovalsForRequest(approvalRequestId: string) {
    return this.prisma.client.approvalRequestStageApproval.findMany({
      where: { approvalRequestId },
      include: {
        approvalWorkflowStage: true,
        approvedBy: { select: { id: true, name: true, email: true } },
      },
    });
  }
}
