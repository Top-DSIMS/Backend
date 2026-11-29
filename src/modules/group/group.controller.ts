import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiQuery,
  ApiTags,
} from '@nestjs/swagger';
import { ApiStandardAuthResponses } from '../../common/swagger/standard-api-responses.decorator';
import { Roles, UserRole } from '../../common/decorators/roles.decorator';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Audit } from '../../common/interceptors/audit-log.interceptor';
import { PaginationDto } from '../../common/dto/pagination.dto';
import { ParseUuidPipe } from '../../common/pipes/parse-uuid.pipe';
import { AddGroupMemberDto } from './dto/add-group-member.dto';
import { CreateGroupDto } from './dto/create-group.dto';
import { UpdateGroupDto } from './dto/update-group.dto';
import { GroupService } from './group.service';

@ApiTags('Groups')
@ApiBearerAuth('access-token')
@ApiStandardAuthResponses()
@UseGuards(RolesGuard)
@Roles(UserRole.ADMIN, UserRole.SUPER_ADMIN)
@Controller('groups')
export class GroupController {
  constructor(private readonly groupService: GroupService) {}

  @Get()
  @ApiOperation({ summary: 'List all groups' })
  @ApiQuery({
    name: 'search',
    required: false,
    description: 'Search in name or description',
  })
  @ApiQuery({
    name: 'limit',
    required: false,
    type: Number,
    description: 'Max records to return (default 20)',
  })
  @ApiQuery({
    name: 'offset',
    required: false,
    type: Number,
    description: 'Records to skip (default 0)',
  })
  @ApiQuery({
    name: 'sortBy',
    required: false,
    enum: ['name', 'createdAt', 'updatedAt'],
    description: 'Sort field',
  })
  @ApiQuery({
    name: 'sortOrder',
    required: false,
    enum: ['asc', 'desc'],
    description: 'Sort direction',
  })
  @ApiOkResponse({
    description:
      'Paginated array of groups: { data, total, page, limit, offset }',
  })
  findAll(
    @Query('search') search?: string,
    @Query() pagination?: PaginationDto,
  ) {
    return this.groupService.findAll({
      search,
      limit: pagination?.limit,
      offset: pagination?.offset,
      sortBy: pagination?.sortBy,
      sortOrder: pagination?.sortOrder,
    });
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get a group by ID with its members' })
  @ApiParam({ name: 'id', description: 'Group UUID' })
  @ApiOkResponse({ description: 'Group record with members' })
  @ApiNotFoundResponse({ description: 'Group not found' })
  findOne(@Param('id', ParseUuidPipe) id: string) {
    return this.groupService.findById(id);
  }

  @Post()
  @Audit({ action: 'CREATE', entityType: 'Group' })
  @ApiOperation({ summary: 'Create a new group' })
  @ApiOkResponse({ description: 'Created group record' })
  create(@Body() dto: CreateGroupDto) {
    return this.groupService.create(dto);
  }

  @Patch(':id')
  @Audit({
    action: 'UPDATE',
    resourceIdParam: 'id',
    entityType: 'Group',
  })
  @ApiOperation({ summary: 'Update a group' })
  @ApiParam({ name: 'id', description: 'Group UUID' })
  @ApiOkResponse({ description: 'Updated group record' })
  @ApiNotFoundResponse({ description: 'Group not found' })
  update(@Param('id', ParseUuidPipe) id: string, @Body() dto: UpdateGroupDto) {
    return this.groupService.update(id, dto);
  }

  @Delete(':id')
  @Audit({
    action: 'DELETE',
    resourceIdParam: 'id',
    entityType: 'Group',
  })
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Delete a group' })
  @ApiParam({ name: 'id', description: 'Group UUID' })
  @ApiNoContentResponse({ description: 'Group deleted' })
  @ApiNotFoundResponse({ description: 'Group not found' })
  remove(@Param('id', ParseUuidPipe) id: string) {
    return this.groupService.remove(id);
  }

  @Post(':id/members')
  @Audit({
    action: 'CREATE',
    resourceIdParam: 'id',
    entityType: 'GroupMember',
  })
  @ApiOperation({ summary: 'Add a user to a group' })
  @ApiParam({ name: 'id', description: 'Group UUID' })
  @ApiOkResponse({ description: 'Member added to group' })
  @ApiNotFoundResponse({ description: 'Group not found' })
  addMember(
    @Param('id', ParseUuidPipe) id: string,
    @Body() dto: AddGroupMemberDto,
  ) {
    return this.groupService.addMember(id, dto);
  }

  @Delete(':id/members/:userId')
  @Audit({
    action: 'DELETE',
    resourceIdParam: 'id',
    entityType: 'GroupMember',
  })
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Remove a user from a group' })
  @ApiParam({ name: 'id', description: 'Group UUID' })
  @ApiParam({ name: 'userId', description: 'User UUID to remove' })
  @ApiNoContentResponse({ description: 'Member removed from group' })
  @ApiNotFoundResponse({ description: 'Group or member not found' })
  removeMember(
    @Param('id', ParseUuidPipe) id: string,
    @Param('userId') userId: string,
  ) {
    return this.groupService.removeMember(id, userId);
  }
}
