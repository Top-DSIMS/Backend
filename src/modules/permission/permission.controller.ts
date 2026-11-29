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
import { RequirePermission } from '../../common/decorators/require-permission.decorator';
import { PermissionGuard } from '../../common/guards/permission.guard';
import { ParseUuidPipe } from '../../common/pipes/parse-uuid.pipe';
import { AssignRolePermissionDto } from './dto/assign-role-permission.dto';
import { AssignUserRoleDto } from './dto/assign-user-role.dto';
import { CreateCustomRoleDto } from './dto/create-custom-role.dto';
import { CreatePolicyDto } from './dto/create-permission.dto';
import { UpdateCustomRoleDto } from './dto/update-custom-role.dto';
import { UpdatePolicyDto } from './dto/update-permission.dto';
import { PermissionService } from './permission.service';

@ApiTags('Permissions')
@ApiBearerAuth('access-token')
@ApiStandardAuthResponses()
@Controller('permissions')
export class PermissionController {
  constructor(private readonly permissionService: PermissionService) {}

  // ── Policies ──────────────────────────────────────────────────────────────

  @Get('policies')
  @UseGuards(PermissionGuard)
  @RequirePermission({ resource: 'system:roles', action: 'list' })
  @ApiOperation({ summary: 'List all access control policies' })
  @ApiOkResponse({ description: 'Array of policy records' })
  findAllPolicies() {
    return this.permissionService.findAllPolicies();
  }

  @Get('policies/:id')
  @UseGuards(PermissionGuard)
  @RequirePermission({
    resource: 'system:roles',
    action: 'read',
    resourceIdParam: 'id',
  })
  @ApiOperation({ summary: 'Get a single policy by ID' })
  @ApiParam({ name: 'id', description: 'Policy UUID' })
  @ApiOkResponse({ description: 'Policy record' })
  @ApiNotFoundResponse({ description: 'Policy not found' })
  findPolicy(@Param('id', ParseUuidPipe) id: string) {
    return this.permissionService.findPolicyById(id);
  }

  @Post('policies')
  @UseGuards(PermissionGuard)
  @RequirePermission({ resource: 'system:roles', action: 'create' })
  @ApiOperation({ summary: 'Create a new access control policy' })
  @ApiOkResponse({ description: 'Created policy record' })
  createPolicy(@Body() dto: CreatePolicyDto) {
    return this.permissionService.createPolicy(dto);
  }

  @Patch('policies/:id')
  @UseGuards(PermissionGuard)
  @RequirePermission({
    resource: 'system:roles',
    action: 'update',
    resourceIdParam: 'id',
  })
  @ApiOperation({ summary: 'Update an access control policy' })
  @ApiParam({ name: 'id', description: 'Policy UUID' })
  @ApiOkResponse({ description: 'Updated policy record' })
  @ApiNotFoundResponse({ description: 'Policy not found' })
  updatePolicy(
    @Param('id', ParseUuidPipe) id: string,
    @Body() dto: UpdatePolicyDto,
  ) {
    return this.permissionService.updatePolicy(id, dto);
  }

  @Delete('policies/:id')
  @UseGuards(PermissionGuard)
  @RequirePermission({
    resource: 'system:roles',
    action: 'delete',
    resourceIdParam: 'id',
  })
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Delete an access control policy' })
  @ApiParam({ name: 'id', description: 'Policy UUID' })
  @ApiNoContentResponse({ description: 'Policy deleted' })
  @ApiNotFoundResponse({ description: 'Policy not found' })
  removePolicy(@Param('id', ParseUuidPipe) id: string) {
    return this.permissionService.removePolicy(id);
  }

  // ── Custom Roles ──────────────────────────────────────────────────────────

  @Get('roles')
  @UseGuards(PermissionGuard)
  @RequirePermission({ resource: 'system:roles', action: 'list' })
  @ApiOperation({ summary: 'List all custom roles with their permissions' })
  @ApiQuery({
    name: 'search',
    required: false,
    description: 'Search in name, slug, or description',
  })
  @ApiQuery({
    name: 'scopeType',
    required: false,
    enum: ['global', 'workspace', 'project'],
    description: 'Filter by scope type',
  })
  @ApiQuery({
    name: 'isSystem',
    required: false,
    enum: ['true', 'false'],
    description: 'Filter by system vs custom roles',
  })
  @ApiOkResponse({
    description: 'Array of CustomRole records including assigned permissions',
  })
  findAllRoles(
    @Query('search') search?: string,
    @Query('scopeType') scopeType?: 'global' | 'workspace' | 'project',
    @Query('isSystem') isSystem?: string,
  ) {
    const isSystemFilter =
      isSystem === 'true' ? true : isSystem === 'false' ? false : undefined;
    return this.permissionService.findAllCustomRoles({
      search,
      scopeType,
      isSystem: isSystemFilter,
    });
  }

  @Get('roles/:id')
  @UseGuards(PermissionGuard)
  @RequirePermission({
    resource: 'system:roles',
    action: 'read',
    resourceIdParam: 'id',
  })
  @ApiOperation({ summary: 'Get a custom role by ID' })
  @ApiParam({ name: 'id', description: 'CustomRole UUID' })
  @ApiOkResponse({ description: 'CustomRole record with permissions' })
  @ApiNotFoundResponse({ description: 'Custom role not found' })
  findRole(@Param('id', ParseUuidPipe) id: string) {
    return this.permissionService.findCustomRoleById(id);
  }

  @Get('roles/:id/users')
  @UseGuards(PermissionGuard)
  @RequirePermission({
    resource: 'system:roles',
    action: 'list',
    resourceIdParam: 'id',
  })
  @ApiOperation({ summary: 'List all users assigned to a custom role' })
  @ApiParam({ name: 'id', description: 'CustomRole UUID' })
  @ApiOkResponse({
    description: 'Array of users with the custom role assigned',
  })
  @ApiNotFoundResponse({ description: 'Custom role not found' })
  findRoleUsers(@Param('id', ParseUuidPipe) id: string) {
    return this.permissionService.findUsersByCustomRole(id);
  }

  @Post('roles')
  @UseGuards(PermissionGuard)
  @RequirePermission({ resource: 'system:roles', action: 'create' })
  @ApiOperation({ summary: 'Create a custom role' })
  @ApiOkResponse({ description: 'Created CustomRole record' })
  createRole(@Body() dto: CreateCustomRoleDto) {
    return this.permissionService.createCustomRole(dto);
  }

  @Patch('roles/:id')
  @UseGuards(PermissionGuard)
  @RequirePermission({
    resource: 'system:roles',
    action: 'update',
    resourceIdParam: 'id',
  })
  @ApiOperation({ summary: 'Update a custom role name or description' })
  @ApiParam({ name: 'id', description: 'CustomRole UUID' })
  @ApiOkResponse({ description: 'Updated CustomRole record' })
  @ApiNotFoundResponse({ description: 'Custom role not found' })
  updateRole(
    @Param('id', ParseUuidPipe) id: string,
    @Body() dto: UpdateCustomRoleDto,
  ) {
    return this.permissionService.updateCustomRole(id, dto);
  }

  @Delete('roles/:id')
  @UseGuards(PermissionGuard)
  @RequirePermission({
    resource: 'system:roles',
    action: 'delete',
    resourceIdParam: 'id',
  })
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Delete a custom role' })
  @ApiParam({ name: 'id', description: 'CustomRole UUID' })
  @ApiNoContentResponse({ description: 'Custom role deleted' })
  @ApiNotFoundResponse({ description: 'Custom role not found' })
  deleteRole(@Param('id', ParseUuidPipe) id: string) {
    return this.permissionService.deleteCustomRole(id);
  }

  @Post('roles/:id/permissions')
  @UseGuards(PermissionGuard)
  @RequirePermission({
    resource: 'system:roles',
    action: 'update',
    resourceIdParam: 'id',
  })
  @ApiOperation({
    summary: 'Assign a permission (resource + action) to a custom role',
  })
  @ApiParam({ name: 'id', description: 'CustomRole UUID' })
  @ApiOkResponse({ description: 'RolePermission record created' })
  @ApiNotFoundResponse({ description: 'Custom role not found' })
  assignRolePermission(
    @Param('id', ParseUuidPipe) id: string,
    @Body() dto: AssignRolePermissionDto,
  ) {
    return this.permissionService.assignRolePermission(id, dto);
  }

  @Post('roles/:id/assign')
  @UseGuards(PermissionGuard)
  @RequirePermission({
    resource: 'system:roles',
    action: 'assign',
    resourceIdParam: 'id',
  })
  @ApiOperation({ summary: 'Assign a custom role to a user' })
  @ApiParam({ name: 'id', description: 'CustomRole UUID' })
  @ApiOkResponse({ description: 'UserCustomRole record created' })
  @ApiNotFoundResponse({ description: 'Custom role not found' })
  assignUserRole(
    @Param('id', ParseUuidPipe) id: string,
    @Body() dto: AssignUserRoleDto,
  ) {
    return this.permissionService.assignUserRole(id, dto);
  }

  @Delete('roles/:id/assign/:userId')
  @UseGuards(PermissionGuard)
  @RequirePermission({
    resource: 'system:roles',
    action: 'update',
    resourceIdParam: 'id',
  })
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Revoke a custom role from a user' })
  @ApiParam({ name: 'id', description: 'CustomRole UUID' })
  @ApiParam({ name: 'userId', description: 'User UUID' })
  @ApiNoContentResponse({ description: 'Role revoked from user' })
  @ApiNotFoundResponse({ description: 'Custom role not found' })
  revokeUserRole(
    @Param('id', ParseUuidPipe) id: string,
    @Param('userId') userId: string,
  ) {
    return this.permissionService.revokeUserRole(id, userId);
  }

  @Delete('roles/:roleId/permissions/:permissionId')
  @UseGuards(PermissionGuard)
  @RequirePermission({
    resource: 'system:roles',
    action: 'update',
    resourceIdParam: 'roleId',
  })
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Remove a permission from a custom role' })
  @ApiParam({ name: 'roleId', description: 'CustomRole UUID' })
  @ApiParam({ name: 'permissionId', description: 'RolePermission UUID' })
  @ApiNoContentResponse({ description: 'Permission removed from role' })
  @ApiNotFoundResponse({ description: 'Custom role not found' })
  removeRolePermission(
    @Param('roleId', ParseUuidPipe) roleId: string,
    @Param('permissionId', ParseUuidPipe) permissionId: string,
  ) {
    return this.permissionService.removeRolePermission(roleId, permissionId);
  }

  @Get('policies/:id/versions')
  @UseGuards(PermissionGuard)
  @RequirePermission({
    resource: 'system:roles',
    action: 'read',
    resourceIdParam: 'id',
  })
  @ApiOperation({ summary: 'List version history for a policy' })
  @ApiParam({ name: 'id', description: 'Policy UUID' })
  @ApiOkResponse({ description: 'Array of PolicyVersion records' })
  @ApiNotFoundResponse({ description: 'Policy not found' })
  getPolicyVersions(@Param('id', ParseUuidPipe) id: string) {
    return this.permissionService.getPolicyVersions(id);
  }

  // ── Resources & Actions ───────────────────────────────────────────────────

  @Get('resources')
  @UseGuards(PermissionGuard)
  @RequirePermission({ resource: 'system:roles', action: 'read' })
  @ApiOperation({
    summary: 'List all permission resources (e.g. Project, Task, Document)',
  })
  @ApiOkResponse({ description: 'Array of PermissionResource records' })
  findAllResources() {
    return this.permissionService.findAllResources();
  }

  @Get('actions')
  @UseGuards(PermissionGuard)
  @RequirePermission({ resource: 'system:roles', action: 'read' })
  @ApiOperation({
    summary: 'List all permission actions (e.g. read, write, delete)',
  })
  @ApiOkResponse({ description: 'Array of PermissionAction records' })
  findAllActions() {
    return this.permissionService.findAllActions();
  }
}
