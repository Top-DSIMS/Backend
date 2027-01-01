import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';
import { assertAdmin } from '../../common/utils/assert-admin.util';
import { paginatedResponse } from '../../utils/paginate';
import { AuthService } from '../../auth/auth.service';
import type { AuthSession } from '../../auth/auth.service';
import { AuditReadService } from '../audit/audit-read.service';
import { PermissionService } from '../permission/permission.service';
import { UserRepository } from '../user/user.repository';
import { AdminRepository } from './admin.repository';
import { AdminCreateUserDto } from './dto/admin-create-user.dto';
import { AdminUpdateUserDto } from './dto/admin-update-user.dto';
import { SystemRole } from './dto/admin-update-role.dto';
import { UpdateStatusDto } from '../user/dto/update-status.dto';

/** Same mapping as the seed (`mapUsersToAuthorityBundles`). */
const BUNDLE_SLUG_BY_ROLE: Record<SystemRole, string> = {
  [SystemRole.USER]: 'staff',
  [SystemRole.ADMIN]: 'platform_admin',
  [SystemRole.SUPER_ADMIN]: 'super_admin',
};

@Injectable()
export class AdminUserService {
  constructor(
    private readonly authService: AuthService,
    private readonly userRepository: UserRepository,
    private readonly adminRepository: AdminRepository,
    private readonly permissionService: PermissionService,
    private readonly auditReadService: AuditReadService,
  ) {}

  async findAll(opts?: {
    search?: string;
    status?: string;
    availabilityStatus?: string;
    role?: string;
    isEmailVerified?: boolean;
    limit?: number;
    offset?: number;
    sortBy?: string;
    sortOrder?: 'asc' | 'desc';
  }) {
    const { data, total } = await this.userRepository.findAll(opts);
    const limit = opts?.limit ?? 20;
    const offset = opts?.offset ?? 0;
    return paginatedResponse(data, total, limit, offset);
  }

  async findById(id: string) {
    const user = await this.userRepository.findById(id);
    if (!user) throw new NotFoundException(`User ${id} not found`);
    return user;
  }

  async createUser(
    dto: AdminCreateUserDto,
    actor: AuthSession['user'],
  ): Promise<{ user: AuthSession['user'] }> {
    assertAdmin(actor, 'create staff accounts');
    const actorRole = actor.role;
    const role = dto.role ?? SystemRole.USER;
    if (
      dto.role === SystemRole.SUPER_ADMIN &&
      actorRole !== SystemRole.SUPER_ADMIN
    ) {
      throw new ForbiddenException(
        'Only SUPER_ADMIN can create users with SUPER_ADMIN role',
      );
    }

    if (dto.staffRole && role !== SystemRole.USER) {
      throw new BadRequestException(
        'staffRole cannot be combined with an admin role',
      );
    }

    const bundleSlug = dto.staffRole ?? BUNDLE_SLUG_BY_ROLE[role];
    const bundle = await this.adminRepository.findBundleBySlug(bundleSlug);
    if (!bundle) {
      throw new InternalServerErrorException(
        `Authority bundle ${bundleSlug} is missing`,
      );
    }

    const { data } = await this.authService.signUpEmail({
      name: dto.name,
      email: dto.email,
      password: dto.password,
    });

    await this.adminRepository.grantStaffRole(data.user.id, role, bundle.id);

    if (dto.verifyEmail) {
      await this.adminRepository.verifyUserEmail(data.user.id);
    }

    const updatedUser = await this.userRepository.findById(data.user.id);
    return { user: updatedUser as unknown as AuthSession['user'] };
  }

  async updateUser(id: string, dto: AdminUpdateUserDto) {
    await this.findById(id);
    return this.userRepository.update(id, dto);
  }

  async removeUser(id: string) {
    await this.findById(id);
    return this.userRepository.softDelete(id);
  }

  async restoreUser(id: string, actor: AuthSession['user']) {
    assertAdmin(actor, 'restore accounts');
    const user = await this.userRepository.findById(id);
    if (!user) throw new NotFoundException(`User ${id} not found`);
    if (!user.deletedAt) {
      throw new ForbiddenException(`User ${id} is not deleted`);
    }
    return this.adminRepository.restoreUser(id);
  }

  async verifyUserEmail(userId: string, actor: AuthSession['user']) {
    assertAdmin(actor, 'verify email addresses');
    const user = await this.adminRepository.findUserById(userId);
    if (!user) throw new NotFoundException(`User ${userId} not found`);
    return this.adminRepository.verifyUserEmail(userId);
  }

  async updateStatus(
    id: string,
    dto: UpdateStatusDto,
    actor: AuthSession['user'],
  ) {
    assertAdmin(actor, 'change account status');
    await this.findById(id);
    return this.userRepository.updateStatus(id, dto as Record<string, unknown>);
  }

  /**
   * The permission layer lets everyone update their own user record, so role
   * and status changes check for an admin here as well.
   */
  async updateRole(id: string, role: SystemRole, actor: AuthSession['user']) {
    assertAdmin(actor, 'change roles');
    await this.findById(id);
    const actorRole = actor.role;
    if (
      role === SystemRole.SUPER_ADMIN &&
      actorRole !== SystemRole.SUPER_ADMIN
    ) {
      throw new ForbiddenException(
        'Only SUPER_ADMIN can assign SUPER_ADMIN role',
      );
    }
    return this.adminRepository.updateUserRole(id, role);
  }

  async getAuditLogs(
    id: string,
    filters: {
      action?: string;
      entityType?: string;
      entityId?: string;
      messageContains?: string;
      from?: string;
      to?: string;
      limit?: number;
      offset?: number;
    } = {},
  ) {
    await this.findById(id);
    return this.auditReadService.findAll({ ...filters, actorUserId: id });
  }

  async bulkAssignRoles(
    userId: string,
    customRoleIds: string[],
    actor: AuthSession['user'],
  ) {
    assertAdmin(actor, 'assign roles');
    await this.findById(userId);
    const results = await Promise.all(
      customRoleIds.map((roleId) =>
        this.permissionService.assignUserRole(roleId, { userId }),
      ),
    );
    return { userId, assigned: results.length };
  }
}
