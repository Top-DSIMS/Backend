import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import type { AuthSession } from '../../auth/auth.service';
import { assertAdmin } from '../../common/utils/assert-admin.util';
import { paginatedResponse } from '../../utils/paginate';
import { PrismaService } from '../../prisma/prisma.service';
import { resolveUserId } from '../../utils/resolve-user-id';
import { AdminRepository } from './admin.repository';
import { UpdateAdminDto } from './dto/update-admin.dto';

@Injectable()
export class AdminService {
  constructor(
    private readonly adminRepository: AdminRepository,
    private readonly prisma: PrismaService,
  ) {}

  async findAll(opts?: {
    search?: string;
    limit?: number;
    offset?: number;
    sortBy?: string;
    sortOrder?: 'asc' | 'desc';
  }) {
    try {
      const { data, total } = await this.adminRepository.findAll(opts);
      const limit = opts?.limit ?? 20;
      const offset = opts?.offset ?? 0;
      return paginatedResponse(data, total, limit, offset);
    } catch (error) {
      throw error;
    }
  }

  async findById(idOrRef: string) {
    const admin = await this.adminRepository.findByIdOrReferenceId(idOrRef);
    if (!admin) throw new NotFoundException(`Admin ${idOrRef} not found`);
    return admin;
  }

  async findByUserId(userId: string) {
    const admin = await this.adminRepository.findByUserId(userId);
    if (!admin)
      throw new NotFoundException(`Admin for user ${userId} not found`);
    return admin;
  }

  async create(
    userIdOrRef: string,
    isSuperAdmin = false,
    actor: AuthSession['user'],
  ) {
    assertAdmin(actor, 'promote users');
    this.assertMaySetSuperAdmin(isSuperAdmin, actor);
    const userId = await resolveUserId(this.prisma.client, userIdOrRef);
    const referenceId = `VID-ADM-${randomUUID().slice(0, 8).toUpperCase()}`;
    return this.adminRepository.create({ userId, isSuperAdmin, referenceId });
  }

  async update(
    idOrRef: string,
    dto: UpdateAdminDto,
    actor: AuthSession['user'],
  ) {
    assertAdmin(actor, 'change admin privileges');
    this.assertMaySetSuperAdmin(dto.isSuperAdmin, actor);
    const admin = await this.findById(idOrRef);
    return this.adminRepository.update(admin.id, dto);
  }

  private assertMaySetSuperAdmin(
    isSuperAdmin: boolean | undefined,
    actor: AuthSession['user'],
  ) {
    if (isSuperAdmin && actor.role !== 'SUPER_ADMIN') {
      throw new ForbiddenException(
        'Only SUPER_ADMIN can grant super-admin privileges',
      );
    }
  }

  async remove(idOrRef: string) {
    const admin = await this.findById(idOrRef);
    return this.adminRepository.delete(admin.id);
  }
}
