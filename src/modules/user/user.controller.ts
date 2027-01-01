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
import { SelfService } from '../../common/decorators/self-service.decorator';
import { PermissionGuard } from '../../common/guards/permission.guard';
import { Audit } from '../../common/interceptors/audit-log.interceptor';
import { PaginationDto } from '../../common/dto/pagination.dto';
import { AuthUser } from '../../common/decorators/auth-user.decorator';
import type { AuthSession } from '../../auth/auth.service';
import { UpdateAddressDto } from './dto/update-address.dto';
import { UpdateFcmTokenDto } from './dto/update-fcm-token.dto';
import { UpdatePreferencesDto } from './dto/update-preferences.dto';
import { UpdateStatusDto } from './dto/update-status.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { UserService } from './user.service';

@ApiTags('Users')
@ApiBearerAuth('access-token')
@ApiStandardAuthResponses()
@UseGuards(PermissionGuard)
@Controller('users')
export class UserController {
  constructor(private readonly userService: UserService) {}

  @Get()
  @ApiOperation({ summary: 'List all users' })
  @ApiQuery({
    name: 'search',
    required: false,
    description:
      'Optional search string to filter by name, email, phone, firstName, lastName, or referenceId',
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
  @ApiOkResponse({
    description:
      'Paginated array of users: { data, total, page, limit, offset }',
  })
  @RequirePermission({ resource: 'system:users', action: 'list' })
  findAll(
    @Query('search') search?: string,
    @Query() pagination?: PaginationDto,
  ) {
    return this.userService.findAll({
      search,
      limit: pagination?.limit,
      offset: pagination?.offset,
      sortBy: pagination?.sortBy,
      sortOrder: pagination?.sortOrder,
    });
  }

  @Get('me')
  @SelfService()
  @ApiOperation({
    summary:
      'Get the authenticated user profile with preferences and custom roles',
  })
  @ApiOkResponse({
    description:
      'Authenticated user record including preferences and custom role assignments with their permissions',
  })
  getMe(@AuthUser() user: AuthSession['user']) {
    return this.userService.getMe(user.id);
  }

  @Get('me/permissions')
  @SelfService()
  @ApiOperation({
    summary: "Get the authenticated user's effective permissions",
    description:
      'Returns the full permissions map for all resources the user has access to. ' +
      'Pass ?resource=<slug> to query a specific resource (e.g. ?resource=project:details). ' +
      'Pass ?scope=frontend to return only UI-relevant permissions (resources with scope ui or both).',
  })
  @ApiQuery({
    name: 'resource',
    required: false,
    description: 'PermissionResource slug to filter (e.g. project:details)',
  })
  @ApiQuery({
    name: 'scope',
    required: false,
    description:
      "Return set: 'frontend' for UI-only permissions, 'all' or omit for all",
    enum: ['frontend', 'all'],
  })
  @ApiOkResponse({
    description: 'Array of { resource, permissions } objects',
  })
  getMyPermissions(
    @AuthUser() user: AuthSession['user'],
    @Query('resource') resource?: string,
    @Query('scope') scope?: string,
  ) {
    const userRole: string = user.role ?? 'USER';
    return this.userService.getMyPermissions(
      user.id,
      userRole,
      resource,
      scope,
    );
  }

  @Patch('me/fcm-token')
  @SelfService()
  @Audit({ action: 'UPDATE', entityType: 'User' })
  @ApiOperation({
    summary:
      'Register or update the FCM device token for the authenticated user',
    description:
      'Call this from the client app after obtaining a Firebase registration token. Used to deliver push notifications.',
  })
  @ApiOkResponse({ description: 'FCM token updated' })
  updateFcmToken(
    @AuthUser() user: AuthSession['user'],
    @Body() dto: UpdateFcmTokenDto,
  ) {
    return this.userService.updateFcmToken(user.id, dto.fcmToken);
  }

  @Get('me/preferences')
  @SelfService()
  @ApiOperation({
    summary: "Get the authenticated user's display preferences",
  })
  @ApiOkResponse({
    description: '{ theme, fontSize, language }; defaults when never saved',
  })
  getMyPreferences(@AuthUser() user: AuthSession['user']) {
    return this.userService.getMyPreferences(user.id);
  }

  @Patch('me/preferences')
  @SelfService()
  @Audit({ action: 'UPDATE', entityType: 'UserPreferences' })
  @ApiOperation({
    summary: "Update the authenticated user's display preferences",
  })
  @ApiOkResponse({ description: 'Saved preferences' })
  updateMyPreferences(
    @AuthUser() user: AuthSession['user'],
    @Body() dto: UpdatePreferencesDto,
  ) {
    return this.userService.upsertPreferences(user.id, dto);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get a user by ID' })
  @ApiParam({ name: 'id', description: 'User UUID' })
  @ApiOkResponse({ description: 'User record' })
  @ApiNotFoundResponse({ description: 'User not found' })
  @RequirePermission({
    resource: 'system:users',
    action: 'read',
    resourceIdParam: 'id',
  })
  findOne(@Param('id') id: string) {
    return this.userService.findById(id);
  }

  @Patch(':id')
  @Audit({
    action: 'UPDATE',
    resourceIdParam: 'id',
    entityType: 'User',
  })
  @ApiOperation({ summary: 'Update a user profile' })
  @ApiParam({ name: 'id', description: 'User UUID' })
  @ApiOkResponse({ description: 'Updated user record' })
  @ApiNotFoundResponse({ description: 'User not found' })
  @RequirePermission({
    resource: 'system:users',
    action: 'update',
    resourceIdParam: 'id',
  })
  update(@Param('id') id: string, @Body() dto: UpdateUserDto) {
    return this.userService.update(id, dto);
  }

  @Delete(':id')
  @Audit({
    action: 'DELETE',
    resourceIdParam: 'id',
    entityType: 'User',
  })
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Soft-delete a user' })
  @ApiParam({ name: 'id', description: 'User UUID' })
  @ApiNoContentResponse({ description: 'User deleted' })
  @ApiNotFoundResponse({ description: 'User not found' })
  @RequirePermission({
    resource: 'system:users',
    action: 'delete',
    resourceIdParam: 'id',
  })
  remove(@Param('id') id: string) {
    return this.userService.remove(id);
  }

  @Patch(':id/status')
  @Audit({
    action: 'UPDATE',
    resourceIdParam: 'id',
    entityType: 'User',
  })
  @ApiOperation({ summary: 'Update user status and availability' })
  @ApiParam({ name: 'id', description: 'User UUID' })
  @ApiOkResponse({ description: 'Updated user status' })
  @RequirePermission({
    resource: 'system:users',
    action: 'update',
    resourceIdParam: 'id',
  })
  updateStatus(@Param('id') id: string, @Body() dto: UpdateStatusDto) {
    return this.userService.updateStatus(id, dto);
  }

  // ── Preferences ───────────────────────────────────────────────────────────

  @Get(':id/preferences')
  @ApiOperation({ summary: 'Get user preferences' })
  @ApiParam({ name: 'id', description: 'User UUID' })
  @ApiOkResponse({ description: 'User preferences' })
  @RequirePermission({
    resource: 'system:users',
    action: 'read',
    resourceIdParam: 'id',
  })
  getPreferences(@Param('id') id: string) {
    return this.userService.getPreferences(id);
  }

  @Patch(':id/preferences')
  @Audit({
    action: 'UPDATE',
    resourceIdParam: 'id',
    entityType: 'UserPreferences',
  })
  @ApiOperation({ summary: 'Update user preferences (upsert)' })
  @ApiParam({ name: 'id', description: 'User UUID' })
  @ApiOkResponse({ description: 'Updated preferences' })
  @RequirePermission({
    resource: 'system:users',
    action: 'update',
    resourceIdParam: 'id',
  })
  upsertPreferences(
    @Param('id') id: string,
    @Body() dto: UpdatePreferencesDto,
  ) {
    return this.userService.upsertPreferences(id, dto);
  }

  // ── Address ───────────────────────────────────────────────────────────────

  @Get(':id/address')
  @ApiOperation({ summary: 'Get user address' })
  @ApiParam({ name: 'id', description: 'User UUID' })
  @ApiOkResponse({ description: 'User address' })
  @RequirePermission({
    resource: 'system:users',
    action: 'read',
    resourceIdParam: 'id',
  })
  getAddress(@Param('id') id: string) {
    return this.userService.getAddress(id);
  }

  @Patch(':id/address')
  @Audit({
    action: 'UPDATE',
    resourceIdParam: 'id',
    entityType: 'UserAddress',
  })
  @ApiOperation({ summary: 'Update user address (upsert)' })
  @ApiParam({ name: 'id', description: 'User UUID' })
  @ApiOkResponse({ description: 'Updated address' })
  @RequirePermission({
    resource: 'system:users',
    action: 'update',
    resourceIdParam: 'id',
  })
  upsertAddress(@Param('id') id: string, @Body() dto: UpdateAddressDto) {
    return this.userService.upsertAddress(id, dto);
  }

  // ── Security / 2FA ────────────────────────────────────────────────────────

  @Get(':id/security')
  @ApiOperation({ summary: 'Get 2FA security settings for a user' })
  @ApiParam({ name: 'id', description: 'User UUID' })
  @ApiOkResponse({ description: 'Security record' })
  @ApiNotFoundResponse({ description: 'User not found' })
  @RequirePermission({
    resource: 'system:users',
    action: 'read',
    resourceIdParam: 'id',
  })
  getSecurity(@Param('id') id: string) {
    return this.userService.getSecurity(id);
  }

  @Post(':id/security/enable-2fa')
  @Audit({
    action: 'UPDATE',
    resourceIdParam: 'id',
    entityType: 'User',
  })
  @ApiOperation({ summary: 'Enable two-factor authentication for a user' })
  @ApiParam({ name: 'id', description: 'User UUID' })
  @ApiOkResponse({ description: '2FA enabled' })
  @ApiNotFoundResponse({ description: 'User not found' })
  @RequirePermission({
    resource: 'system:users',
    action: 'update',
    resourceIdParam: 'id',
  })
  enableTwoFactor(@Param('id') id: string) {
    return this.userService.enableTwoFactor(id);
  }

  @Post(':id/security/disable-2fa')
  @Audit({
    action: 'UPDATE',
    resourceIdParam: 'id',
    entityType: 'User',
  })
  @ApiOperation({ summary: 'Disable two-factor authentication for a user' })
  @ApiParam({ name: 'id', description: 'User UUID' })
  @ApiOkResponse({ description: '2FA disabled' })
  @ApiNotFoundResponse({ description: 'User not found' })
  @RequirePermission({
    resource: 'system:users',
    action: 'update',
    resourceIdParam: 'id',
  })
  disableTwoFactor(@Param('id') id: string) {
    return this.userService.disableTwoFactor(id);
  }

  @Post(':id/security/verify-2fa')
  @Audit({
    action: 'REQUEST',
    resourceIdParam: 'id',
    entityType: 'User',
  })
  @ApiOperation({ summary: 'Verify a 2FA code for a user' })
  @ApiParam({ name: 'id', description: 'User UUID' })
  @ApiBody({
    schema: {
      type: 'object',
      required: ['code'],
      properties: { code: { type: 'string', example: '123456' } },
    },
  })
  @ApiOkResponse({ description: '{ verified: boolean }' })
  @ApiNotFoundResponse({ description: 'User not found' })
  @RequirePermission({
    resource: 'system:users',
    action: 'update',
    resourceIdParam: 'id',
  })
  verifyTwoFactor(@Param('id') id: string, @Body('code') code: string) {
    return this.userService.verifyTwoFactor(id, code);
  }

  @Get(':id/security/backup-codes')
  @ApiOperation({ summary: 'List 2FA backup codes for a user' })
  @ApiParam({ name: 'id', description: 'User UUID' })
  @ApiOkResponse({ description: '{ backupCodes: string[] }' })
  @ApiNotFoundResponse({ description: 'User not found' })
  @RequirePermission({
    resource: 'system:users',
    action: 'read',
    resourceIdParam: 'id',
  })
  getBackupCodes(@Param('id') id: string) {
    return this.userService.getBackupCodes(id);
  }

  // ── Groups & Roles ────────────────────────────────────────────────────────

  @Get(':id/groups')
  @ApiOperation({ summary: 'List groups a user belongs to' })
  @ApiParam({ name: 'id', description: 'User UUID' })
  @ApiOkResponse({ description: 'Array of group memberships' })
  @ApiNotFoundResponse({ description: 'User not found' })
  @RequirePermission({
    resource: 'system:users',
    action: 'read',
    resourceIdParam: 'id',
  })
  getGroups(@Param('id') id: string) {
    return this.userService.getGroups(id);
  }

  @Get(':id/roles')
  @ApiOperation({ summary: "List a user's assigned custom roles" })
  @ApiParam({ name: 'id', description: 'User UUID' })
  @ApiOkResponse({ description: 'Array of custom role assignments' })
  @ApiNotFoundResponse({ description: 'User not found' })
  @RequirePermission({
    resource: 'system:users',
    action: 'read',
    resourceIdParam: 'id',
  })
  getRoles(@Param('id') id: string) {
    return this.userService.getRoles(id);
  }

  @Get(':id/audit-logs')
  @ApiOperation({ summary: 'Get audit log history for a specific user' })
  @ApiParam({ name: 'id', description: 'User UUID' })
  @ApiOkResponse({ description: 'Array of audit log entries for this user' })
  @ApiNotFoundResponse({ description: 'User not found' })
  @RequirePermission({
    resource: 'system:users',
    action: 'read',
    resourceIdParam: 'id',
  })
  async getAuditLogs(@Param('id') id: string) {
    await this.userService.findById(id);
    return this.userService.getAuditLogs(id);
  }
}
