import {
  Body,
  Controller,
  Delete,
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
import { Roles, UserRole } from '../../common/decorators/roles.decorator';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Audit } from '../../common/interceptors/audit-log.interceptor';
import { AuthUser } from '../../common/decorators/auth-user.decorator';
import type { AuthSession } from '../../auth/auth.service';
import { ApprovalService } from './approval.service';
import { CreateApprovalWorkflowDto } from './dto/create-approval-workflow.dto';
import { CreateApprovalWorkflowStageDto } from './dto/create-approval-workflow-stage.dto';
import { UpdateApprovalWorkflowDto } from './dto/update-approval-workflow.dto';
import { UpdateApprovalWorkflowStageDto } from './dto/update-approval-workflow-stage.dto';

@ApiTags('Approval Workflows')
@ApiBearerAuth('access-token')
@ApiStandardAuthResponses()
@UseGuards(RolesGuard)
@Roles(UserRole.SUPER_ADMIN)
@Controller('approval-workflows')
export class ApprovalWorkflowController {
  constructor(private readonly approvalService: ApprovalService) {}

  @Post()
  @Audit({ action: 'CREATE', entityType: 'ApprovalWorkflow' })
  @ApiOperation({
    summary: 'Create a multi-stage approval workflow (super admin)',
  })
  @ApiOkResponse({ description: 'Created approval workflow with stages' })
  create(
    @Body() dto: CreateApprovalWorkflowDto,
    @AuthUser() user: AuthSession['user'],
  ) {
    return this.approvalService
      .createWorkflow(
        {
          name: dto.name,
          description: dto.description,
          scopeType: dto.scopeType,
          workspaceId: dto.workspaceId,
        },
        user.id,
      )
      .then(async (workflow) => {
        if (dto.stages?.length) {
          for (let i = 0; i < dto.stages.length; i++) {
            const s = dto.stages[i];
            await this.approvalService.createWorkflowStage(workflow.id, {
              stageOrder: i + 1,
              name: s.name,
              description: s.description,
              authorityBundleId: s.authorityBundleId,
              approverUserId: s.approverUserId,
              requireAllApprovers: s.requireAllApprovers,
            });
          }
          return this.approvalService.findWorkflowById(workflow.id);
        }
        return workflow;
      });
  }

  @Get()
  @ApiOperation({ summary: 'List approval workflows with optional filters' })
  @ApiQuery({ name: 'workspaceId', required: false })
  @ApiQuery({ name: 'scopeType', required: false })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  @ApiQuery({ name: 'offset', required: false, type: Number })
  @ApiOkResponse({ description: 'Paginated approval workflows' })
  findAll(
    @Query('workspaceId') workspaceId?: string,
    @Query('scopeType') scopeType?: string,
    @Query('limit') limit?: number,
    @Query('offset') offset?: number,
  ) {
    const limitNum = queryInt(limit, { min: 1, max: 100 }) ?? 50;
    const offsetNum = queryInt(offset) ?? 0;
    return this.approvalService.findAllWorkflows(
      { workspaceId, scopeType },
      limitNum,
      offsetNum,
    );
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get one approval workflow with stages' })
  @ApiParam({ name: 'id', description: 'Approval workflow UUID' })
  @ApiOkResponse({ description: 'Approval workflow with stages' })
  @ApiNotFoundResponse({ description: 'Approval workflow not found' })
  findOne(@Param('id') id: string) {
    return this.approvalService.findWorkflowById(id);
  }

  @Patch(':id')
  @Audit({
    action: 'UPDATE',
    resourceIdParam: 'id',
    entityType: 'ApprovalWorkflow',
  })
  @ApiOperation({ summary: 'Update approval workflow metadata' })
  @ApiParam({ name: 'id', description: 'Approval workflow UUID' })
  @ApiOkResponse({ description: 'Updated approval workflow' })
  update(@Param('id') id: string, @Body() dto: UpdateApprovalWorkflowDto) {
    return this.approvalService.updateWorkflow(id, dto);
  }

  @Delete(':id')
  @Audit({
    action: 'DELETE',
    resourceIdParam: 'id',
    entityType: 'ApprovalWorkflow',
  })
  @ApiOperation({ summary: 'Delete approval workflow and its stages' })
  @ApiParam({ name: 'id', description: 'Approval workflow UUID' })
  @ApiOkResponse({ description: 'Approval workflow deleted' })
  delete(@Param('id') id: string) {
    return this.approvalService.deleteWorkflow(id);
  }

  @Post(':id/stages')
  @Audit({
    action: 'CREATE',
    resourceIdParam: 'id',
    entityType: 'ApprovalWorkflowStage',
  })
  @ApiOperation({ summary: 'Add a stage to the workflow' })
  @ApiParam({ name: 'id', description: 'Approval workflow UUID' })
  @ApiOkResponse({ description: 'Created stage' })
  createStage(
    @Param('id') workflowId: string,
    @Body() dto: CreateApprovalWorkflowStageDto,
  ) {
    return this.approvalService.createWorkflowStage(workflowId, {
      stageOrder: dto.stageOrder,
      name: dto.name,
      description: dto.description,
      authorityBundleId: dto.authorityBundleId,
      approverUserId: dto.approverUserId,
      requireAllApprovers: dto.requireAllApprovers,
    });
  }

  @Patch(':id/stages/:stageId')
  @Audit({
    action: 'UPDATE',
    resourceIdParam: 'stageId',
    entityType: 'ApprovalWorkflowStage',
  })
  @ApiOperation({ summary: 'Update a workflow stage' })
  @ApiParam({ name: 'id', description: 'Approval workflow UUID' })
  @ApiParam({ name: 'stageId', description: 'Workflow stage UUID' })
  @ApiOkResponse({ description: 'Updated stage' })
  updateStage(
    @Param('stageId') stageId: string,
    @Body() dto: UpdateApprovalWorkflowStageDto,
  ) {
    return this.approvalService.updateWorkflowStage(stageId, dto);
  }

  @Delete(':id/stages/:stageId')
  @Audit({
    action: 'DELETE',
    resourceIdParam: 'stageId',
    entityType: 'ApprovalWorkflowStage',
  })
  @ApiOperation({ summary: 'Delete a workflow stage' })
  @ApiParam({ name: 'id', description: 'Approval workflow UUID' })
  @ApiParam({ name: 'stageId', description: 'Workflow stage UUID' })
  @ApiOkResponse({ description: 'Stage deleted' })
  deleteStage(@Param('stageId') stageId: string) {
    return this.approvalService.deleteWorkflowStage(stageId);
  }
}
