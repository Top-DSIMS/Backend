import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '@/prisma/prisma.service';
import { NotificationService } from '@/modules/notification/notification.service';
import { ApprovalRepository } from '@/modules/approval/approval.repository';
import { ApprovalService } from '@/modules/approval/approval.service';
import {
  ApprovalEntityType,
  CreateApprovalDto,
} from '@/modules/approval/dto/create-approval.dto';
import { RejectApprovalDto } from '@/modules/approval/dto/reject-approval.dto';
import { ResubmitApprovalDto } from '@/modules/approval/dto/resubmit-approval.dto';

jest.mock('@/utils/reference-id', () => ({
  generateReferenceId: jest.fn().mockResolvedValue('APR-TEST-001'),
}));

describe('ApprovalService', () => {
  const findByIdOrReferenceId = jest.fn();
  const create = jest.fn();
  const updateAndCreateEvent = jest.fn();
  const findWorkflowById = jest.fn();

  const buildService = () => {
    const repo = {
      findByIdOrReferenceId,
      create,
      updateAndCreateEvent,
      findWorkflowById,
    } as unknown as ApprovalRepository;
    const prisma = {
      client: { user: { findFirst: jest.fn() } },
    } as unknown as PrismaService;
    const notifications = {
      dispatch: jest.fn().mockResolvedValue(undefined),
    } as unknown as NotificationService;
    return new ApprovalService(repo, prisma, notifications);
  };

  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('create', () => {
    it('throws when both approverId and approvalWorkflowId provided', async () => {
      const approverUuid = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
      findWorkflowById.mockResolvedValue({ id: 'wf-1' });
      const dto = {
        approvalWorkflowId: 'wf-1',
        approverId: approverUuid,
        entityType: ApprovalEntityType.GENERIC,
        title: 't',
      } as CreateApprovalDto;
      const service = buildService();
      await expect(service.create(dto, 'req-1')).rejects.toThrow(
        /approverId.*approvalWorkflowId/,
      );
      expect(create).not.toHaveBeenCalled();
    });

    it('throws when neither approverId nor approvalWorkflowId provided', async () => {
      const dto = {
        entityType: ApprovalEntityType.GENERIC,
        title: 't',
      } as CreateApprovalDto;
      const service = buildService();
      await expect(service.create(dto, 'req-1')).rejects.toThrow(
        /approverId or approvalWorkflowId/,
      );
      expect(create).not.toHaveBeenCalled();
    });
  });

  describe('approve', () => {
    it('throws when status is not approvable', async () => {
      findByIdOrReferenceId.mockResolvedValue({
        id: 'a1',
        status: 'DRAFT',
        requesterId: 'r1',
        accepterId: 'acc1',
        approvalWorkflowId: null,
        currentWorkflowStageOrder: null,
        entityType: null,
        entityId: null,
        referenceId: 'APR-1',
      });
      const service = buildService();
      await expect(service.approve('a1', 'acc1')).rejects.toThrow(
        BadRequestException,
      );
      expect(updateAndCreateEvent).not.toHaveBeenCalled();
    });
  });

  describe('reject', () => {
    it('throws when status is APPROVED', async () => {
      findByIdOrReferenceId.mockResolvedValue({
        id: 'a1',
        status: 'APPROVED',
        requesterId: 'r1',
        accepterId: 'acc1',
        approvalWorkflowId: null,
        currentWorkflowStageOrder: null,
        entityType: null,
        entityId: null,
        referenceId: 'APR-1',
      });
      const service = buildService();
      const dto = { comment: 'n' } as RejectApprovalDto;
      await expect(service.reject('a1', 'acc1', dto)).rejects.toThrow(
        BadRequestException,
      );
      expect(updateAndCreateEvent).not.toHaveBeenCalled();
    });
  });

  describe('resubmit', () => {
    it('throws when status is not REJECTED', async () => {
      findByIdOrReferenceId.mockResolvedValue({
        id: 'a1',
        status: 'SUBMITTED',
        requesterId: 'r1',
        referenceId: 'APR-1',
      });
      const service = buildService();
      const dto = { comment: 'fix' } as ResubmitApprovalDto;
      await expect(service.resubmit('a1', 'r1', dto)).rejects.toThrow(
        /Must be REJECTED/,
      );
      expect(updateAndCreateEvent).not.toHaveBeenCalled();
    });

    it('throws when actor is not requester', async () => {
      findByIdOrReferenceId.mockResolvedValue({
        id: 'a1',
        status: 'REJECTED',
        requesterId: 'r1',
        referenceId: 'APR-1',
      });
      const service = buildService();
      const dto = {} as ResubmitApprovalDto;
      await expect(service.resubmit('a1', 'other', dto)).rejects.toThrow(
        ForbiddenException,
      );
    });
  });
});
