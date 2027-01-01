import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { AssignRolePermissionDto } from './dto/assign-role-permission.dto';
import { AssignUserRoleDto } from './dto/assign-user-role.dto';
import { CreateCustomRoleDto } from './dto/create-custom-role.dto';
import { CreatePolicyDto } from './dto/create-permission.dto';
import { UpdateCustomRoleDto } from './dto/update-custom-role.dto';
import { UpdatePolicyDto } from './dto/update-permission.dto';
import { PermissionRepository } from './permission.repository';
import { resolveUserId } from '../../utils/resolve-user-id';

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
    const userId = await resolveUserId(this.prisma.client, dto.userId);
    return this.permissionRepository.assignUserRole(userId, roleId);
  }

  async revokeUserRole(roleId: string, userIdOrRef: string) {
    await this.findCustomRoleById(roleId);
    const userId = await resolveUserId(this.prisma.client, userIdOrRef);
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
