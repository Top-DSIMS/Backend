import { Controller, Get, Param, Query, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { RequirePermission } from '../../common/decorators/require-permission.decorator';
import { PermissionGuard } from '../../common/guards/permission.guard';
import { ParseUuidPipe } from '../../common/pipes/parse-uuid.pipe';
import { ApiStandardAuthResponses } from '../../common/swagger/standard-api-responses.decorator';
import {
  ListBranchesQueryDto,
  ListYardsQueryDto,
} from './dto/list-branches-query.dto';
import { OrganizationService } from './organization.service';

@ApiTags('Organization')
@ApiBearerAuth('access-token')
@ApiStandardAuthResponses()
@UseGuards(PermissionGuard)
@Controller()
export class OrganizationController {
  constructor(private readonly organization: OrganizationService) {}

  @Get('branches')
  @ApiOperation({ summary: 'List school branches' })
  @ApiOkResponse({ description: '{ data, total, limit, offset }' })
  @RequirePermission({ resource: 'organization:branches', action: 'list' })
  branches(@Query() query: ListBranchesQueryDto) {
    return this.organization.listBranches(query);
  }

  @Get('branches/:id')
  @ApiOperation({ summary: 'Get a branch with its training yards' })
  @ApiNotFoundResponse({ description: 'Branch not found' })
  @RequirePermission({ resource: 'organization:branches', action: 'read' })
  branch(@Param('id', ParseUuidPipe) id: string) {
    return this.organization.getBranch(id);
  }

  @Get('yards')
  @ApiOperation({ summary: 'List training yards, optionally for one branch' })
  @ApiOkResponse({ description: '{ data, total, limit, offset }' })
  @RequirePermission({ resource: 'organization:branches', action: 'list' })
  yards(@Query() query: ListYardsQueryDto) {
    return this.organization.listYards(query);
  }
}
