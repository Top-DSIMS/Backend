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
  ApiBody,
  ApiCreatedResponse,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiQuery,
  ApiTags,
} from '@nestjs/swagger';
import { queryInt } from '../../common/utils/query-int.util';
import { ApiStandardAuthResponses } from '../../common/swagger/standard-api-responses.decorator';
import { Audit } from '../../common/interceptors/audit-log.interceptor';
import { AuthUser } from '../../common/decorators/auth-user.decorator';
import { RequirePermission } from '../../common/decorators/require-permission.decorator';
import { PermissionGuard } from '../../common/guards/permission.guard';
import { ParseUserIdPipe } from '../../common/pipes/parse-user-id.pipe';
import type { AuthSession } from '../../auth/auth.service';
import { UpdateStatusDto } from '../user/dto/update-status.dto';
import { AdminAssignRolesDto } from './dto/admin-assign-roles.dto';
import { AdminCreateUserDto } from './dto/admin-create-user.dto';
import { AdminUpdateUserDto } from './dto/admin-update-user.dto';
import { AdminUpdateRoleDto } from './dto/admin-update-role.dto';
import { AdminUserService } from './admin-user.service';

@ApiTags('Admin — User Management')
@ApiBearerAuth('access-token')
@ApiStandardAuthResponses()
@Controller('admins/users')
export class AdminUserController {
  constructor(private readonly adminUserService: AdminUserService) {}

  // ── List ──────────────────────────────────────────────────────────────────

  @Get()
  @UseGuards(PermissionGuard)
  @RequirePermission({ resource: 'system:users', action: 'list' })
  @ApiOperation({ summary: 'List all users (admin view)' })
  @ApiQuery({
    name: 'search',
    required: false,
    description: 'Search in name, email, etc.',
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
    enum: ['name', 'email', 'createdAt', 'updatedAt'],
    description: 'Sort field',
  })
  @ApiQuery({
    name: 'sortOrder',
    required: false,
    enum: ['asc', 'desc'],
    description: 'Sort direction',
  })
  @ApiQuery({
    name: 'status',
    required: false,
    enum: ['ACTIVE', 'INACTIVE', 'SUSPENDED', 'BANNED'],
    description: 'Filter by user status',
  })
  @ApiQuery({
    name: 'availabilityStatus',
    required: false,
    enum: ['ACTIVE', 'IN_FIELD', 'IN_MEETING', 'OUT_OF_OFFICE', 'OFFLINE'],
    description: 'Filter by availability status',
  })
  @ApiQuery({
    name: 'role',
    required: false,
    enum: ['USER', 'ADMIN', 'SUPER_ADMIN'],
    description: 'Filter by system role',
  })
  @ApiQuery({
    name: 'isEmailVerified',
    required: false,
    enum: ['true', 'false'],
    description: 'Filter by email verification (true/false)',
  })
  @ApiOkResponse({
    description:
      'Paginated array of users: { data, total, page, limit, offset }',
  })
  findAll(
    @Query('search') search?: string,
    @Query('limit') limit?: number,
    @Query('offset') offset?: number,
    @Query('sortBy') sortBy?: string,
    @Query('sortOrder') sortOrder?: 'asc' | 'desc',
    @Query('status') status?: string,
    @Query('availabilityStatus') availabilityStatus?: string,
    @Query('role') role?: string,
    @Query('isEmailVerified') isEmailVerified?: string,
  ) {
    const isVerified =
      isEmailVerified === 'true'
        ? true
        : isEmailVerified === 'false'
          ? false
          : undefined;
    return this.adminUserService.findAll({
      search,
      limit: queryInt(limit, { min: 1, max: 100 }),
      offset: queryInt(offset),
      sortBy,
      sortOrder,
      status: status && status !== 'all-status' ? status : undefined,
      availabilityStatus:
        availabilityStatus && availabilityStatus !== 'all-availability'
          ? availabilityStatus
          : undefined,
      role: role && role !== 'all-role' ? role : undefined,
      isEmailVerified: isVerified,
    });
  }

  // ── Single user ───────────────────────────────────────────────────────────

  @Get(':id')
  @UseGuards(PermissionGuard)
  @RequirePermission({
    resource: 'system:users',
    action: 'read',
    resourceIdParam: 'id',
  })
  @ApiOperation({ summary: 'Get a user by ID (admin view)' })
  @ApiParam({ name: 'id', description: 'User ID (UUID or Better Auth ID)' })
  @ApiOkResponse({ description: 'User record' })
  @ApiNotFoundResponse({ description: 'User not found' })
  findOne(@Param('id', ParseUserIdPipe) id: string) {
    return this.adminUserService.findById(id);
  }

  // ── Create ────────────────────────────────────────────────────────────────

  @Post()
  @Audit({ action: 'CREATE', entityType: 'User' })
  @UseGuards(PermissionGuard)
  @RequirePermission({ resource: 'system:users', action: 'create' })
  @ApiOperation({
    summary: 'Create a staff account (ADMIN or SUPER_ADMIN only)',
    description:
      'Creates a user via Better Auth (auto-generates referenceId, splits name). ' +
      '`staffRole` chooses what the person may do (registrar, management, trainer, ...). Optionally assigns a system role and/or immediately verifies the email.',
  })
  @ApiCreatedResponse({
    description: 'User created successfully',
    schema: {
      example: {
        user: {
          id: 'uuid',
          email: 'admin@top-ds-ims.local',
          name: 'Kalab Amssalu',
          referenceId: 'SYN-USR-00001',
          role: 'USER',
          isEmailVerified: false,
        },
      },
    },
  })
  createUser(
    @Body() dto: AdminCreateUserDto,
    @AuthUser() actor: AuthSession['user'],
  ) {
    return this.adminUserService.createUser(dto, actor);
  }

  // ── Update profile ────────────────────────────────────────────────────────

  @Patch(':id')
  @Audit({
    action: 'UPDATE',
    resourceIdParam: 'id',
    entityType: 'User',
  })
  @UseGuards(PermissionGuard)
  @RequirePermission({
    resource: 'system:users',
    action: 'update',
    resourceIdParam: 'id',
  })
  @ApiOperation({ summary: 'Update user profile fields' })
  @ApiParam({ name: 'id', description: 'User ID (UUID or Better Auth ID)' })
  @ApiOkResponse({ description: 'Updated user record' })
  @ApiNotFoundResponse({ description: 'User not found' })
  updateUser(
    @Param('id', ParseUserIdPipe) id: string,
    @Body() dto: AdminUpdateUserDto,
  ) {
    return this.adminUserService.updateUser(id, dto);
  }

  // ── Delete ────────────────────────────────────────────────────────────────

  @Delete(':id')
  @Audit({
    action: 'DELETE',
    resourceIdParam: 'id',
    entityType: 'User',
  })
  @UseGuards(PermissionGuard)
  @RequirePermission({
    resource: 'system:users',
    action: 'delete',
    resourceIdParam: 'id',
  })
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Soft-delete a user' })
  @ApiParam({ name: 'id', description: 'User ID (UUID or Better Auth ID)' })
  @ApiNoContentResponse({ description: 'User soft-deleted' })
  @ApiNotFoundResponse({ description: 'User not found' })
  removeUser(@Param('id', ParseUserIdPipe) id: string) {
    return this.adminUserService.removeUser(id);
  }

  // ── Restore ───────────────────────────────────────────────────────────────

  @Patch(':id/restore')
  @Audit({
    action: 'UPDATE',
    resourceIdParam: 'id',
    entityType: 'User',
  })
  @UseGuards(PermissionGuard)
  @RequirePermission({
    resource: 'system:users',
    action: 'update',
    resourceIdParam: 'id',
  })
  @ApiOperation({ summary: 'Restore a soft-deleted user' })
  @ApiParam({ name: 'id', description: 'User ID (UUID or Better Auth ID)' })
  @ApiOkResponse({ description: 'User restored' })
  @ApiNotFoundResponse({ description: 'User not found' })
  restoreUser(
    @Param('id', ParseUserIdPipe) id: string,
    @AuthUser() actor: AuthSession['user'],
  ) {
    return this.adminUserService.restoreUser(id, actor);
  }

  // ── Verify email ──────────────────────────────────────────────────────────

  @Patch(':id/verify-email')
  @Audit({
    action: 'UPDATE',
    resourceIdParam: 'id',
    entityType: 'User',
  })
  @UseGuards(PermissionGuard)
  @RequirePermission({
    resource: 'system:users',
    action: 'update',
    resourceIdParam: 'id',
  })
  @ApiOperation({
    summary: "Manually verify a user's email address",
    description:
      "Marks the user's email as verified without requiring the email verification flow.",
  })
  @ApiParam({ name: 'id', description: 'User ID (UUID or Better Auth ID)' })
  @ApiOkResponse({
    description: 'Email verified successfully',
    schema: {
      example: {
        id: 'uuid',
        email: 'admin@top-ds-ims.local',
        name: 'Kalab Amssalu',
        isEmailVerified: true,
        updatedAt: '2026-03-02T15:00:00.000Z',
      },
    },
  })
  @ApiNotFoundResponse({ description: 'User not found' })
  verifyUserEmail(
    @Param('id', ParseUserIdPipe) id: string,
    @AuthUser() actor: AuthSession['user'],
  ) {
    return this.adminUserService.verifyUserEmail(id, actor);
  }

  // ── Status ────────────────────────────────────────────────────────────────

  @Patch(':id/status')
  @Audit({
    action: 'UPDATE',
    resourceIdParam: 'id',
    entityType: 'User',
  })
  @UseGuards(PermissionGuard)
  @RequirePermission({
    resource: 'system:users',
    action: 'update',
    resourceIdParam: 'id',
  })
  @ApiOperation({ summary: 'Update user status and availability' })
  @ApiParam({ name: 'id', description: 'User ID (UUID or Better Auth ID)' })
  @ApiOkResponse({ description: 'Updated user status' })
  @ApiNotFoundResponse({ description: 'User not found' })
  updateStatus(
    @Param('id', ParseUserIdPipe) id: string,
    @Body() dto: UpdateStatusDto,
    @AuthUser() actor: AuthSession['user'],
  ) {
    return this.adminUserService.updateStatus(id, dto, actor);
  }

  // ── Role ──────────────────────────────────────────────────────────────────

  @Patch(':id/role')
  @Audit({
    action: 'UPDATE',
    resourceIdParam: 'id',
    entityType: 'User',
  })
  @UseGuards(PermissionGuard)
  @RequirePermission({
    resource: 'system:users',
    action: 'update',
    resourceIdParam: 'id',
  })
  @ApiOperation({
    summary: 'Change a user system role',
    description:
      'Only SUPER_ADMIN can assign the SUPER_ADMIN role. ADMIN can assign USER or ADMIN.',
  })
  @ApiParam({ name: 'id', description: 'User ID (UUID or Better Auth ID)' })
  @ApiBody({ type: AdminUpdateRoleDto })
  @ApiOkResponse({
    description: 'Role updated',
    schema: {
      example: {
        id: 'uuid',
        email: 'admin@top-ds-ims.local',
        name: 'Kalab Amssalu',
        role: 'ADMIN',
        updatedAt: '2026-03-02T15:00:00.000Z',
      },
    },
  })
  @ApiNotFoundResponse({ description: 'User not found' })
  updateRole(
    @Param('id', ParseUserIdPipe) id: string,
    @Body() dto: AdminUpdateRoleDto,
    @AuthUser() actor: AuthSession['user'],
  ) {
    return this.adminUserService.updateRole(id, dto.role, actor);
  }

  // ── Bulk custom role assignment ───────────────────────────────────────────

  @Post(':id/roles')
  @Audit({
    action: 'UPDATE',
    resourceIdParam: 'id',
    entityType: 'UserCustomRole',
  })
  @UseGuards(PermissionGuard)
  @RequirePermission({
    resource: 'system:users',
    action: 'update',
    resourceIdParam: 'id',
  })
  @ApiOperation({
    summary: 'Bulk-assign custom roles to a user',
    description:
      'Assigns one or more custom roles to the user in a single request. ' +
      'Existing role assignments are preserved (idempotent upsert per role).',
  })
  @ApiParam({ name: 'id', description: 'User ID (UUID or Better Auth ID)' })
  @ApiOkResponse({
    description: 'Roles assigned successfully',
    schema: {
      example: { userId: 'uuid', assigned: 2 },
    },
  })
  @ApiNotFoundResponse({ description: 'User or custom role not found' })
  bulkAssignRoles(
    @Param('id', ParseUserIdPipe) id: string,
    @Body() dto: AdminAssignRolesDto,
    @AuthUser() actor: AuthSession['user'],
  ) {
    return this.adminUserService.bulkAssignRoles(id, dto.customRoleIds, actor);
  }

  // ── Audit logs ────────────────────────────────────────────────────────────

  @Get(':id/audit-logs')
  @UseGuards(PermissionGuard)
  @RequirePermission({ resource: 'system:audit-log', action: 'read' })
  @ApiOperation({
    summary:
      'Get audit log history for a user (same filters as GET /audit-logs)',
  })
  @ApiParam({ name: 'id', description: 'User ID (UUID or Better Auth ID)' })
  @ApiQuery({ name: 'action', required: false })
  @ApiQuery({ name: 'entityType', required: false })
  @ApiQuery({ name: 'entityId', required: false })
  @ApiQuery({ name: 'messageContains', required: false })
  @ApiQuery({ name: 'from', required: false, description: 'ISO date' })
  @ApiQuery({ name: 'to', required: false, description: 'ISO date' })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  @ApiQuery({ name: 'offset', required: false, type: Number })
  @ApiOkResponse({ description: 'Paginated audit log entries' })
  @ApiNotFoundResponse({ description: 'User not found' })
  getAuditLogs(
    @Param('id', ParseUserIdPipe) id: string,
    @Query('action') action?: string,
    @Query('entityType') entityType?: string,
    @Query('entityId') entityId?: string,
    @Query('messageContains') messageContains?: string,
    @Query('from') from?: string,
    @Query('to') to?: string,
    @Query('limit') limit?: number,
    @Query('offset') offset?: number,
  ) {
    return this.adminUserService.getAuditLogs(id, {
      action,
      entityType,
      entityId,
      messageContains,
      from,
      to,
      limit: queryInt(limit, { min: 1, max: 100 }),
      offset: queryInt(offset),
    });
  }
}
