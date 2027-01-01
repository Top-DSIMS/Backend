import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiQuery,
  ApiTags,
} from '@nestjs/swagger';
import { queryInt } from '../../common/utils/query-int.util';
import { ApiStandardAuthResponses } from '../../common/swagger/standard-api-responses.decorator';
import { RequirePermission } from '../../common/decorators/require-permission.decorator';
import { PermissionGuard } from '../../common/guards/permission.guard';
import { Audit } from '../../common/interceptors/audit-log.interceptor';
import { AuthUser } from '../../common/decorators/auth-user.decorator';
import type { AuthSession } from '../../auth/auth.service';
import { ApprovalService } from './approval.service';
import { CreateApprovalDto } from './dto/create-approval.dto';
import { RejectApprovalDto } from './dto/reject-approval.dto';
import { ResubmitApprovalDto } from './dto/resubmit-approval.dto';
import { UpdateApprovalDto } from './dto/update-approval.dto';

@ApiTags('Approvals')
@ApiBearerAuth('access-token')
@ApiStandardAuthResponses()
@UseGuards(PermissionGuard)
@Controller('approvals')
export class ApprovalController {
  constructor(private readonly approvalService: ApprovalService) {}

  @Get()
  @ApiOperation({ summary: 'List approval requests with optional filters' })
  @ApiQuery({ name: 'requesterId', required: false })
  @ApiQuery({ name: 'accepterId', required: false })
  @ApiQuery({ name: 'status', required: false })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  @ApiQuery({ name: 'offset', required: false, type: Number })
  @ApiQuery({
    name: 'sortBy',
    required: false,
    enum: ['createdAt', 'submittedAt', 'status', 'updatedAt'],
    description: 'Sort field',
  })
  @ApiQuery({
    name: 'sortOrder',
    required: false,
    enum: ['asc', 'desc'],
    description: 'Sort direction',
  })
  @ApiQuery({
    name: 'dateFrom',
    required: false,
    description: 'Filter by createdAt >= (ISO date)',
  })
  @ApiQuery({
    name: 'dateTo',
    required: false,
    description: 'Filter by createdAt <= (ISO date)',
  })
  @ApiOkResponse({
    description:
      'Paginated approval requests: { data, total, limit, offset, page }',
  })
  @RequirePermission({ resource: 'approval:requests', action: 'list' })
  findAll(
    @Query('requesterId') requesterId?: string,
    @Query('accepterId') accepterId?: string,
    @Query('status') status?: string,
    @Query('limit') limit?: number,
    @Query('offset') offset?: number,
    @Query('sortBy') sortBy?: string,
    @Query('sortOrder') sortOrder?: 'asc' | 'desc',
    @Query('dateFrom') dateFrom?: string,
    @Query('dateTo') dateTo?: string,
  ) {
    const limitNum = queryInt(limit, { min: 1, max: 100 }) ?? 20;
    const offsetNum = queryInt(offset) ?? 0;
    return this.approvalService.findAll(
      {
        requesterId,
        accepterId,
        status,
        sortBy,
        sortOrder,
        dateFrom,
        dateTo,
      },
      limitNum,
      offsetNum,
    );
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get a single approval request with events' })
  @ApiParam({ name: 'id', description: 'Approval request UUID' })
  @ApiOkResponse({ description: 'Approval request record with events' })
  @ApiNotFoundResponse({ description: 'Approval request not found' })
  @RequirePermission({
    resource: 'approval:requests',
    action: 'read',
    resourceIdParam: 'id',
  })
  findOne(@Param('id') id: string) {
    return this.approvalService.findById(id);
  }

  @Get(':id/timeline')
  @ApiOperation({
    summary: 'Get approval request timeline (events ordered by createdAt)',
  })
  @ApiParam({ name: 'id', description: 'Approval request UUID' })
  @ApiOkResponse({
    description: 'List of events with statusBefore, statusAfter, denialReason',
  })
  @ApiNotFoundResponse({ description: 'Approval request not found' })
  @RequirePermission({
    resource: 'approval:requests',
    action: 'read',
    resourceIdParam: 'id',
  })
  getTimeline(@Param('id') id: string) {
    return this.approvalService.getTimeline(id);
  }

  @Post()
  @Audit({ action: 'CREATE', entityType: 'ApprovalRequest' })
  @ApiOperation({ summary: 'Create an approval request in DRAFT state' })
  @ApiOkResponse({ description: 'Created approval request' })
  @RequirePermission({ resource: 'approval:requests', action: 'create' })
  create(
    @Body() dto: CreateApprovalDto,
    @AuthUser() user: AuthSession['user'],
  ) {
    return this.approvalService.create(dto, user.id);
  }

  @Patch(':id')
  @Audit({
    action: 'UPDATE',
    resourceIdParam: 'id',
    entityType: 'ApprovalRequest',
  })
  @ApiOperation({ summary: 'Update an approval request (metadata only)' })
  @ApiParam({ name: 'id', description: 'Approval request UUID' })
  @ApiOkResponse({ description: 'Updated approval request' })
  @RequirePermission({
    resource: 'approval:requests',
    action: 'update',
    resourceIdParam: 'id',
  })
  update(@Param('id') id: string, @Body() dto: UpdateApprovalDto) {
    return this.approvalService.update(id, dto);
  }

  // ── State Machine ─────────────────────────────────────────────────────────

  @Post(':id/submit')
  @Audit({
    action: 'REQUEST',
    resourceIdParam: 'id',
    entityType: 'ApprovalRequest',
  })
  @ApiOperation({ summary: 'Submit approval request: DRAFT → SUBMITTED' })
  @ApiParam({ name: 'id', description: 'Approval request UUID' })
  @ApiOkResponse({ description: 'Approval request submitted' })
  @RequirePermission({
    resource: 'approval:requests',
    action: 'update',
    resourceIdParam: 'id',
  })
  submit(@Param('id') id: string, @AuthUser() user: AuthSession['user']) {
    return this.approvalService.submit(id, user.id);
  }

  @Post(':id/approve')
  @Audit({
    action: 'APPROVE',
    resourceIdParam: 'id',
    entityType: 'ApprovalRequest',
  })
  @ApiOperation({
    summary: 'Approve request: SUBMITTED/PENDING/RESUBMITTED → APPROVED',
  })
  @ApiParam({ name: 'id', description: 'Approval request UUID' })
  @ApiOkResponse({ description: 'Approval request approved' })
  @RequirePermission({
    resource: 'approval:requests',
    action: 'approve',
    resourceIdParam: 'id',
  })
  approve(@Param('id') id: string, @AuthUser() user: AuthSession['user']) {
    return this.approvalService.approve(id, user.id);
  }

  @Post(':id/reject')
  @Audit({
    action: 'REJECT',
    resourceIdParam: 'id',
    entityType: 'ApprovalRequest',
  })
  @ApiOperation({
    summary: 'Reject request: SUBMITTED/PENDING/RESUBMITTED → REJECTED',
  })
  @ApiParam({ name: 'id', description: 'Approval request UUID' })
  @ApiOkResponse({ description: 'Approval request rejected' })
  @RequirePermission({
    resource: 'approval:requests',
    action: 'reject',
    resourceIdParam: 'id',
  })
  reject(
    @Param('id') id: string,
    @Body() dto: RejectApprovalDto,
    @AuthUser() user: AuthSession['user'],
  ) {
    return this.approvalService.reject(id, user.id, dto);
  }

  @Post(':id/resubmit')
  @Audit({
    action: 'REQUEST_UPDATE',
    resourceIdParam: 'id',
    entityType: 'ApprovalRequest',
  })
  @ApiOperation({ summary: 'Resubmit request: REJECTED → RESUBMITTED' })
  @ApiParam({ name: 'id', description: 'Approval request UUID' })
  @ApiOkResponse({ description: 'Approval request resubmitted' })
  @RequirePermission({
    resource: 'approval:requests',
    action: 'update',
    resourceIdParam: 'id',
  })
  resubmit(
    @Param('id') id: string,
    @Body() dto: ResubmitApprovalDto,
    @AuthUser() user: AuthSession['user'],
  ) {
    return this.approvalService.resubmit(id, user.id, dto);
  }
}
