import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import type { Prisma } from '../../../prisma/generated/client';
import { generateReferenceId } from '../../utils/reference-id';
import { resolveUserId } from '../../utils/resolve-user-id';
import { PrismaService } from '../../prisma/prisma.service';
import { NotificationService } from '../notification/notification.service';
import { ApprovalRepository } from './approval.repository';
import { CreateApprovalDto } from './dto/create-approval.dto';
import { RejectApprovalDto } from './dto/reject-approval.dto';
import { ResubmitApprovalDto } from './dto/resubmit-approval.dto';
import { UpdateApprovalDto } from './dto/update-approval.dto';

@Injectable()
export class ApprovalService {
  private readonly logger = new Logger(ApprovalService.name);

  constructor(
    private readonly approvalRepository: ApprovalRepository,
    private readonly prisma: PrismaService,
    private readonly notificationService: NotificationService,
  ) {}

  async findAll(
    filters: {
      requesterId?: string;
      accepterId?: string;
      status?: string;
      dateFrom?: string;
      dateTo?: string;
      sortBy?: string;
      sortOrder?: 'asc' | 'desc';
    },
    limit = 20,
    offset = 0,
  ) {
    const take = Math.min(Math.max(1, limit), 100);
    const [data, total] = await Promise.all([
      this.approvalRepository.findAll(filters, take, offset),
      this.approvalRepository.countAll(filters),
    ]);
    return {
      data,
      total,
      limit: take,
      offset,
      page: Math.floor(offset / take) + 1,
    };
  }

  async findById(idOrRef: string) {
    const approval =
      await this.approvalRepository.findByIdOrReferenceId(idOrRef);
    if (!approval)
      throw new NotFoundException(`ApprovalRequest ${idOrRef} not found`);
    return approval;
  }

  async create(dto: CreateApprovalDto, requesterId: string) {
    if (dto.approvalWorkflowId && dto.approverId) {
      throw new BadRequestException(
        'Provide either approverId (single approver) or approvalWorkflowId (multi-stage), not both.',
      );
    }
    if (!dto.approvalWorkflowId && !dto.approverId) {
      throw new BadRequestException(
        'Provide either approverId or approvalWorkflowId.',
      );
    }
    const referenceId = await generateReferenceId(
      this.prisma.client,
      'approvalRequest',
      'APR',
    );
    const accepterId = dto.approverId
      ? await resolveUserId(this.prisma.client, dto.approverId)
      : undefined;
    if (dto.entityType === 'DOCUMENT' && !dto.entityId) {
      throw new BadRequestException(
        'entityId is required when entityType is DOCUMENT.',
      );
    }
    const workflow = dto.approvalWorkflowId
      ? await this.approvalRepository.findWorkflowById(dto.approvalWorkflowId)
      : null;
    if (dto.approvalWorkflowId && !workflow) {
      throw new NotFoundException(
        `ApprovalWorkflow ${dto.approvalWorkflowId} not found.`,
      );
    }
    return this.approvalRepository.create({
      referenceId,
      requesterId,
      accepterId: accepterId ?? null,
      entityType: dto.entityType,
      entityId: dto.entityId ?? null,
      status: 'DRAFT',
      meta: {
        title: dto.title ?? '',
        description: dto.description ?? '',
      },
      approvalWorkflowId: dto.approvalWorkflowId ?? null,
      currentWorkflowStageOrder: dto.approvalWorkflowId ? 1 : null,
    } as Prisma.ApprovalRequestUncheckedCreateInput);
  }

  async update(idOrRef: string, dto: UpdateApprovalDto) {
    const approval = await this.findById(idOrRef);
    return this.approvalRepository.update(
      approval.id,
      dto as Prisma.ApprovalRequestUncheckedUpdateInput,
    );
  }

  // ── State Machine ─────────────────────────────────────────────────────────

  async submit(idOrRef: string, actorId: string) {
    const approval = await this.findById(idOrRef);
    const id = approval.id;
    if (approval.status !== 'DRAFT') {
      throw new BadRequestException(
        `Cannot submit an approval in status '${approval.status}'. Must be DRAFT.`,
      );
    }
    if (approval.requesterId !== actorId) {
      throw new ForbiddenException(
        'Only the requester can submit this approval request',
      );
    }

    return this.approvalRepository.updateAndCreateEvent(
      id,
      {
        status: 'SUBMITTED',
        submittedAt: new Date(),
      } as Prisma.ApprovalRequestUncheckedUpdateInput,
      {
        eventType: 'SUBMITTED',
        actorId,
        statusBefore: approval.status,
        statusAfter: 'SUBMITTED',
      },
    );
  }

  async approve(idOrRef: string, actorId: string) {
    const approval = await this.findById(idOrRef);
    const id = approval.id;

    if (
      approval.approvalWorkflowId != null &&
      approval.currentWorkflowStageOrder != null
    ) {
      return this.approveWorkflowStage(idOrRef, actorId);
    }

    if (!['SUBMITTED', 'PENDING', 'RESUBMITTED'].includes(approval.status)) {
      throw new BadRequestException(
        `Cannot approve an approval in status '${approval.status}'.`,
      );
    }
    if (approval.accepterId && approval.accepterId !== actorId) {
      throw new ForbiddenException(
        'Only the designated approver can approve this request',
      );
    }

    const updated = await this.approvalRepository.updateAndCreateEvent(
      id,
      {
        status: 'APPROVED',
        decidedAt: new Date(),
        accepterId: actorId,
      } as Prisma.ApprovalRequestUncheckedUpdateInput,
      {
        eventType: 'APPROVED',
        actorId,
        statusBefore: approval.status,
        statusAfter: 'APPROVED',
      },
    );

    await this.linkEntityApprovalRequestId(
      id,
      approval.entityType,
      approval.entityId,
      'APPROVED',
    );

    this.notificationService
      .dispatch({
        recipientId: approval.requesterId,
        senderId: actorId,
        title: 'Approval Request Approved',
        content: `Your approval request ${approval.referenceId} has been approved.`,
        entityType: 'ApprovalRequest',
        entityId: id,
      })
      .catch((err) => {
        this.logger.warn(
          `Failed to dispatch approval notification for ${id}: ${err instanceof Error ? err.message : String(err)}`,
        );
      });

    return updated;
  }

  async reject(idOrRef: string, actorId: string, dto: RejectApprovalDto) {
    const approval = await this.findById(idOrRef);
    const id = approval.id;

    if (
      approval.approvalWorkflowId != null &&
      approval.currentWorkflowStageOrder != null
    ) {
      return this.rejectWorkflowStage(idOrRef, actorId, dto);
    }

    if (!['SUBMITTED', 'PENDING', 'RESUBMITTED'].includes(approval.status)) {
      throw new BadRequestException(
        `Cannot reject an approval in status '${approval.status}'.`,
      );
    }
    if (approval.accepterId && approval.accepterId !== actorId) {
      throw new ForbiddenException(
        'Only the designated approver can reject this request',
      );
    }

    const updated = await this.approvalRepository.updateAndCreateEvent(
      id,
      {
        status: 'REJECTED',
        decidedAt: new Date(),
        rejectionComment: dto.comment,
      } as Prisma.ApprovalRequestUncheckedUpdateInput,
      {
        eventType: 'REJECTED',
        actorId,
        comment: dto.comment,
        denialReason: dto.comment ?? undefined,
        statusBefore: approval.status,
        statusAfter: 'REJECTED',
      },
    );

    this.notificationService
      .dispatch({
        recipientId: approval.requesterId,
        senderId: actorId,
        title: 'Approval Request Rejected',
        content: `Your approval request ${approval.referenceId} has been rejected.${dto.comment ? ` Reason: ${dto.comment}` : ''}`,
        entityType: 'ApprovalRequest',
        entityId: id,
      })
      .catch((err) => {
        this.logger.warn(
          `Failed to dispatch rejection notification for ${id}: ${err instanceof Error ? err.message : String(err)}`,
        );
      });

    return updated;
  }

  async resubmit(idOrRef: string, actorId: string, dto: ResubmitApprovalDto) {
    const approval = await this.findById(idOrRef);
    const id = approval.id;
    if (approval.status !== 'REJECTED') {
      throw new BadRequestException(
        `Cannot resubmit an approval in status '${approval.status}'. Must be REJECTED.`,
      );
    }
    if (approval.requesterId !== actorId) {
      throw new ForbiddenException(
        'Only the requester can resubmit this approval request',
      );
    }

    return this.approvalRepository.updateAndCreateEvent(
      id,
      {
        status: 'RESUBMITTED',
        submittedAt: new Date(),
        decidedAt: null,
        rejectionComment: null,
      } as Prisma.ApprovalRequestUncheckedUpdateInput,
      {
        eventType: 'RESUBMITTED',
        actorId,
        comment: dto.comment,
        statusBefore: approval.status,
        statusAfter: 'RESUBMITTED',
      },
    );
  }

  /** Return approval request timeline (events ordered by createdAt asc). */
  async getTimeline(idOrRef: string) {
    const approval =
      await this.approvalRepository.findByIdOrReferenceId(idOrRef);
    if (!approval)
      throw new NotFoundException(`ApprovalRequest ${idOrRef} not found`);
    return this.approvalRepository.findTimeline(approval.id);
  }

  // ── Multi-stage workflow ─────────────────────────────────────────────────

  /** Approve current workflow stage; advance to next or set APPROVED when last. */
  private async approveWorkflowStage(idOrRef: string, actorId: string) {
    const approval = await this.findById(idOrRef);
    const id = approval.id;
    if (!['SUBMITTED', 'PENDING', 'RESUBMITTED'].includes(approval.status)) {
      throw new BadRequestException(
        `Cannot approve an approval in status '${approval.status}'.`,
      );
    }
    const stages = await this.approvalRepository.findWorkflowStagesOrdered(
      approval.approvalWorkflowId!,
    );
    const currentStage = stages.find(
      (s) => s.stageOrder === approval.currentWorkflowStageOrder,
    );
    if (!currentStage) {
      throw new BadRequestException(
        `Current workflow stage ${approval.currentWorkflowStageOrder} not found.`,
      );
    }
    await this.assertActorCanApproveStage(currentStage, actorId);

    const existing =
      await this.approvalRepository.findStageApprovalsForRequest(id);
    const alreadyApproved = existing.some(
      (a) =>
        a.approvalWorkflowStageId === currentStage.id &&
        a.approvedById === actorId,
    );
    if (alreadyApproved) {
      throw new BadRequestException('You have already approved this stage.');
    }

    await this.approvalRepository.createStageApproval({
      approvalRequestId: id,
      approvalWorkflowStageId: currentStage.id,
      approvedById: actorId,
    });

    const stageComplete =
      !currentStage.requireAllApprovers ||
      (await this.isStageFullyApproved(currentStage, id));

    if (!stageComplete) {
      return this.findById(idOrRef);
    }

    const isLastStage = approval.currentWorkflowStageOrder === stages.length;
    if (isLastStage) {
      const updated = await this.approvalRepository.updateAndCreateEvent(
        id,
        {
          status: 'APPROVED',
          decidedAt: new Date(),
          accepterId: actorId,
          currentWorkflowStageOrder: null,
        } as Prisma.ApprovalRequestUncheckedUpdateInput,
        {
          eventType: 'APPROVED',
          actorId,
          statusBefore: approval.status,
          statusAfter: 'APPROVED',
        },
      );
      await this.linkEntityApprovalRequestId(
        id,
        approval.entityType,
        approval.entityId,
        'APPROVED',
      );
      this.notificationService
        .dispatch({
          recipientId: approval.requesterId,
          senderId: actorId,
          title: 'Approval Request Approved',
          content: `Your approval request ${approval.referenceId} has been approved.`,
          entityType: 'ApprovalRequest',
          entityId: id,
        })
        .catch((err) => {
          this.logger.warn(
            `Failed to dispatch approval notification for ${id}: ${err instanceof Error ? err.message : String(err)}`,
          );
        });
      return updated;
    }

    const nextOrder = approval.currentWorkflowStageOrder! + 1;
    return this.approvalRepository.updateAndCreateEvent(
      id,
      {
        currentWorkflowStageOrder: nextOrder,
      } as Prisma.ApprovalRequestUncheckedUpdateInput,
      {
        eventType: 'APPROVED',
        actorId,
        comment: `Stage ${currentStage.name} approved; advanced to stage ${nextOrder}.`,
        statusBefore: approval.status,
        statusAfter: approval.status,
      },
    );
  }

  private async rejectWorkflowStage(
    idOrRef: string,
    actorId: string,
    dto: RejectApprovalDto,
  ) {
    const approval = await this.findById(idOrRef);
    const id = approval.id;
    if (!['SUBMITTED', 'PENDING', 'RESUBMITTED'].includes(approval.status)) {
      throw new BadRequestException(
        `Cannot reject an approval in status '${approval.status}'.`,
      );
    }
    const stages = await this.approvalRepository.findWorkflowStagesOrdered(
      approval.approvalWorkflowId!,
    );
    const currentStage = stages.find(
      (s) => s.stageOrder === approval.currentWorkflowStageOrder,
    );
    if (currentStage) {
      await this.assertActorCanApproveStage(currentStage, actorId);
    }

    const updated = await this.approvalRepository.updateAndCreateEvent(
      id,
      {
        status: 'REJECTED',
        decidedAt: new Date(),
        rejectionComment: dto.comment,
        currentWorkflowStageOrder: null,
      } as Prisma.ApprovalRequestUncheckedUpdateInput,
      {
        eventType: 'REJECTED',
        actorId,
        comment: dto.comment,
        denialReason: dto.comment ?? undefined,
        statusBefore: approval.status,
        statusAfter: 'REJECTED',
      },
    );
    this.notificationService
      .dispatch({
        recipientId: approval.requesterId,
        senderId: actorId,
        title: 'Approval Request Rejected',
        content: `Your approval request ${approval.referenceId} has been rejected.${dto.comment ? ` Reason: ${dto.comment}` : ''}`,
        entityType: 'ApprovalRequest',
        entityId: id,
      })
      .catch((err) => {
        this.logger.warn(
          `Failed to dispatch rejection notification for ${id}: ${err instanceof Error ? err.message : String(err)}`,
        );
      });
    return updated;
  }

  private async assertActorCanApproveStage(
    stage: { approverUserId: string | null; authorityBundleId: string | null },
    actorId: string,
  ): Promise<void> {
    if (stage.approverUserId === actorId) return;
    if (stage.authorityBundleId) {
      const user = await this.prisma.client.user.findUnique({
        where: { id: actorId },
        select: { authorityBundleId: true },
      });
      if (user?.authorityBundleId === stage.authorityBundleId) return;
    }
    throw new ForbiddenException(
      'You are not authorized to approve or reject this stage.',
    );
  }

  /** When requireAllApprovers: stage is complete when every user with the stage's bundle has approved. */
  private async isStageFullyApproved(
    stage: {
      id: string;
      requireAllApprovers: boolean;
      authorityBundleId: string | null;
    },
    approvalRequestId: string,
  ): Promise<boolean> {
    if (!stage.requireAllApprovers) return true;
    const stageApprovals =
      await this.approvalRepository.findStageApprovalsForRequest(
        approvalRequestId,
      );
    const approverIds = [
      ...new Set(
        stageApprovals
          .filter((a) => a.approvalWorkflowStageId === stage.id)
          .map((a) => a.approvedById),
      ),
    ];
    if (!stage.authorityBundleId) return approverIds.length >= 1;
    const usersWithBundle = await this.prisma.client.user.count({
      where: { authorityBundleId: stage.authorityBundleId },
    });
    return approverIds.length >= usersWithBundle;
  }

  // ── Workflow CRUD ───────────────────────────────────────────────────────

  async createWorkflow(
    dto: {
      name: string;
      description?: string;
      scopeType: string;
      workspaceId?: string;
    },
    createdById: string,
  ) {
    return this.approvalRepository.createWorkflow({
      ...dto,
      createdById,
    });
  }

  async findAllWorkflows(
    filters?: { workspaceId?: string; scopeType?: string },
    limit = 50,
    offset = 0,
  ) {
    const [data, total] = await Promise.all([
      this.approvalRepository.findAllWorkflows(filters, limit, offset),
      this.approvalRepository.countWorkflows(filters),
    ]);
    return { data, total, limit, offset };
  }

  async findWorkflowById(id: string) {
    const w = await this.approvalRepository.findWorkflowById(id);
    if (!w) throw new NotFoundException(`ApprovalWorkflow ${id} not found`);
    return w;
  }

  async updateWorkflow(
    id: string,
    dto: {
      name?: string;
      description?: string;
      scopeType?: string;
      workspaceId?: string;
    },
  ) {
    await this.findWorkflowById(id);
    return this.approvalRepository.updateWorkflow(id, dto);
  }

  async deleteWorkflow(id: string) {
    await this.findWorkflowById(id);
    return this.approvalRepository.deleteWorkflow(id);
  }

  async createWorkflowStage(
    workflowId: string,
    dto: {
      stageOrder?: number;
      name: string;
      description?: string;
      authorityBundleId?: string;
      approverUserId?: string;
      requireAllApprovers?: boolean;
    },
  ) {
    await this.findWorkflowById(workflowId);
    const stages =
      await this.approvalRepository.findWorkflowStagesOrdered(workflowId);
    const nextOrder =
      dto.stageOrder ??
      (stages.length === 0
        ? 1
        : Math.max(...stages.map((s) => s.stageOrder)) + 1);
    return this.approvalRepository.createWorkflowStage(workflowId, {
      ...dto,
      stageOrder: nextOrder,
    });
  }

  async updateWorkflowStage(
    stageId: string,
    dto: {
      name?: string;
      description?: string;
      authorityBundleId?: string;
      approverUserId?: string;
      requireAllApprovers?: boolean;
    },
  ) {
    return this.approvalRepository.updateWorkflowStage(stageId, dto);
  }

  async deleteWorkflowStage(stageId: string) {
    return this.approvalRepository.deleteWorkflowStage(stageId);
  }

  /**
   * Extension hook: when an approval is APPROVED, link back to domain entities (e.g. Document).
   * Wire your own tables here when you add them to the schema.
   */
  private async linkEntityApprovalRequestId(
    _approvalRequestId: string,
    _entityType: string,
    _entityId: string | null,
    _status: string,
  ): Promise<void> {
    void _approvalRequestId;
    void _entityType;
    void _entityId;
    void _status;
  }
}
