import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { AssignRolePermissionDto } from './dto/assign-role-permission.dto';
import { AssignUserRoleDto } from './dto/assign-user-role.dto';
import { CreateCustomRoleDto } from './dto/create-custom-role.dto';
import { CreatePolicyDto } from './dto/create-permission.dto';
import { UpdateCustomRoleDto } from './dto/update-custom-role.dto';
import { UpdatePolicyDto } from './dto/update-permission.dto';
import { PermissionRepository } from './permission.repository';

@Injectable()
export class PermissionService {
  constructor(
    private readonly permissionRepository: PermissionRepository,
    private readonly prisma: PrismaService,
  ) {}

  findAllPolicies() {
    return this.permissionRepository.findAllPolicies();
  }

  async findPolicyById(id: string) {
    const policy = await this.permissionRepository.findPolicyById(id);
    if (!policy) throw new NotFoundException(`Policy ${id} not found`);
    return policy;
  }

  createPolicy(dto: CreatePolicyDto) {
    return this.permissionRepository.createPolicy(dto);
  }

  async updatePolicy(id: string, dto: UpdatePolicyDto) {
    await this.findPolicyById(id);
    return this.permissionRepository.updatePolicy(id, dto);
  }

  async removePolicy(id: string) {
    await this.findPolicyById(id);
    return this.permissionRepository.deletePolicy(id);
  }

  // ── Custom Roles ──────────────────────────────────────────────────────────

  findAllCustomRoles(opts?: {
    search?: string;
    scopeType?: 'global' | 'workspace' | 'project';
    isSystem?: boolean;
  }) {
    return this.permissionRepository.findAllCustomRoles(opts);
  }

  async findCustomRoleById(id: string) {
    const role = await this.permissionRepository.findCustomRoleById(id);
    if (!role) throw new NotFoundException(`CustomRole ${id} not found`);
    return role;
  }

  createCustomRole(dto: CreateCustomRoleDto) {
    return this.permissionRepository.createCustomRole(dto);
  }

  async updateCustomRole(id: string, dto: UpdateCustomRoleDto) {
    await this.findCustomRoleById(id);
    return this.permissionRepository.updateCustomRole(id, dto);
  }

  async deleteCustomRole(id: string) {
    await this.findCustomRoleById(id);
    return this.permissionRepository.deleteCustomRole(id);
  }

  async assignRolePermission(roleId: string, dto: AssignRolePermissionDto) {
    await this.findCustomRoleById(roleId);
    return this.permissionRepository.assignRolePermission(
      roleId,
      dto.permissionResourceId,
      dto.permissionActionId,
    );
  }

  async assignUserRole(roleId: string, dto: AssignUserRoleDto) {
    await this.findCustomRoleById(roleId);
    const userId = await this.resolveUserId(dto.userId);
    return this.permissionRepository.assignUserRole(userId, roleId);
  }

  /** Resolves userId (UUID, referenceId, or Better Auth id) to User.id. */
  private async resolveUserId(userIdOrRef: string): Promise<string> {
    const uuidV4 =
      /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
    if (uuidV4.test(userIdOrRef)) return userIdOrRef;
    const user = await this.prisma.client.user.findFirst({
      where: {
        OR: [{ id: userIdOrRef }, { referenceId: userIdOrRef }],
      },
      select: { id: true },
    });
    if (!user) {
      throw new BadRequestException(
        `User not found for id or referenceId: ${userIdOrRef}`,
      );
    }
    return user.id;
  }

  async revokeUserRole(roleId: string, userIdOrRef: string) {
    await this.findCustomRoleById(roleId);
    const userId = await this.resolveUserId(userIdOrRef);
    return this.permissionRepository.removeUserRole(userId, roleId);
  }

  async removeRolePermission(roleId: string, permissionId: string) {
    await this.findCustomRoleById(roleId);
    return this.permissionRepository.removeRolePermission(permissionId);
  }

  async getPolicyVersions(policyId: string) {
    await this.findPolicyById(policyId);
    return this.permissionRepository.findPolicyVersions(policyId);
  }

  async findUsersByCustomRole(roleId: string) {
    await this.findCustomRoleById(roleId);
    return this.permissionRepository.findUsersByCustomRole(roleId);
  }

  // ── Resources & Actions ───────────────────────────────────────────────────

  findAllResources() {
    return this.permissionRepository.findAllResources();
  }

  findAllActions() {
    return this.permissionRepository.findAllActions();
  }
}
