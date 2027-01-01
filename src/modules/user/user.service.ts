import { Injectable, NotFoundException } from '@nestjs/common';
import { paginatedResponse } from '../../utils/paginate';
import { PermissionResolverService } from '../permission/permission-resolver.service';
import { UpdateAddressDto } from './dto/update-address.dto';
import { UpdatePreferencesDto } from './dto/update-preferences.dto';
import { UpdateStatusDto } from './dto/update-status.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { UserRepository } from './user.repository';

@Injectable()
export class UserService {
  constructor(
    private readonly userRepository: UserRepository,
    private readonly permissionResolver: PermissionResolverService,
  ) {}

  async findAll(opts?: {
    search?: string;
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

  async findById(idOrRef: string) {
    const user = await this.userRepository.findByIdOrReferenceId(idOrRef);
    if (!user) throw new NotFoundException(`User ${idOrRef} not found`);
    return user;
  }

  async getMe(idOrRef: string) {
    const user = await this.userRepository.findByIdOrReferenceId(idOrRef);
    if (!user) throw new NotFoundException(`User ${idOrRef} not found`);
    return this.userRepository.findMeById(user.id);
  }

  async getMyPermissions(
    userId: string,
    userSystemRole: string,
    resourceSlug?: string,
    scope?: string,
  ) {
    return this.permissionResolver.getMyPermissions(
      userId,
      userSystemRole,
      resourceSlug,
      scope as 'api' | 'ui' | 'frontend' | 'all' | undefined,
    );
  }

  async update(idOrRef: string, dto: UpdateUserDto) {
    const user = await this.findById(idOrRef);
    return this.userRepository.update(user.id, dto);
  }

  async remove(idOrRef: string) {
    const user = await this.findById(idOrRef);
    return this.userRepository.softDelete(user.id);
  }

  async updateStatus(idOrRef: string, dto: UpdateStatusDto) {
    const user = await this.findById(idOrRef);
    return this.userRepository.updateStatus(
      user.id,
      dto as Record<string, unknown>,
    );
  }

  // ── Preferences ───────────────────────────────────────────────────────────

  async getPreferences(idOrRef: string) {
    const user = await this.findById(idOrRef);
    return this.userRepository.getPreferences(user.id);
  }

  /** Own preferences; the schema defaults when the user never saved any. */
  async getMyPreferences(userId: string) {
    return (
      (await this.userRepository.getPreferences(userId)) ?? {
        userId,
        theme: 'light',
        fontSize: 14,
        language: 'en',
      }
    );
  }

  async upsertPreferences(idOrRef: string, dto: UpdatePreferencesDto) {
    const user = await this.findById(idOrRef);
    return this.userRepository.upsertPreferences(user.id, dto);
  }

  // ── Address ───────────────────────────────────────────────────────────────

  async getAddress(idOrRef: string) {
    const user = await this.findById(idOrRef);
    return this.userRepository.getAddress(user.id);
  }

  async upsertAddress(idOrRef: string, dto: UpdateAddressDto) {
    const user = await this.findById(idOrRef);
    return this.userRepository.upsertAddress(user.id, dto);
  }

  // ── Security / 2FA ────────────────────────────────────────────────────────

  async getSecurity(idOrRef: string) {
    const user = await this.findById(idOrRef);
    const security = await this.userRepository.getSecurity(user.id);
    if (!security) {
      return this.userRepository.upsertSecurity(user.id, {
        twoFactorEnabled: false,
      });
    }
    return security;
  }

  async enableTwoFactor(idOrRef: string) {
    const user = await this.findById(idOrRef);
    return this.userRepository.upsertSecurity(user.id, {
      twoFactorEnabled: true,
    });
  }

  async disableTwoFactor(idOrRef: string) {
    const user = await this.findById(idOrRef);
    return this.userRepository.upsertSecurity(user.id, {
      twoFactorEnabled: false,
      twoFactorSecret: undefined,
      isCodeVerified: false,
    });
  }

  async verifyTwoFactor(idOrRef: string, code: string) {
    const user = await this.findById(idOrRef);
    const security = await this.userRepository.getSecurity(user.id);
    const isValid = security?.twoFactorSecret === code;
    if (isValid) {
      await this.userRepository.upsertSecurity(user.id, {
        isCodeVerified: true,
      });
    }
    return { verified: isValid };
  }

  async getBackupCodes(idOrRef: string) {
    const user = await this.findById(idOrRef);
    const security = await this.userRepository.getSecurity(user.id);
    return { backupCodes: security?.backupCodes ?? [] };
  }

  // ── Groups ────────────────────────────────────────────────────────────────

  async getGroups(idOrRef: string) {
    const user = await this.findById(idOrRef);
    return this.userRepository.getGroups(user.id);
  }

  // ── Custom Roles ──────────────────────────────────────────────────────────

  async getRoles(idOrRef: string) {
    const user = await this.findById(idOrRef);
    return this.userRepository.getRoles(user.id);
  }

  // ── Audit Logs ────────────────────────────────────────────────────────────

  async getAuditLogs(idOrRef: string) {
    const user = await this.findById(idOrRef);
    return this.userRepository.getAuditLogs(user.id);
  }

  // ── FCM Token ─────────────────────────────────────────────────────────────

  async updateFcmToken(idOrRef: string, fcmToken: string) {
    const user = await this.findById(idOrRef);
    return this.userRepository.updateFcmToken(user.id, fcmToken);
  }
}
