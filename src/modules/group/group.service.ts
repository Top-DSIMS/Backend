import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { paginatedResponse } from '../../utils/paginate';
import { PrismaService } from '../../prisma/prisma.service';
import { resolveUserId } from '../../utils/resolve-user-id';
import { AddGroupMemberDto } from './dto/add-group-member.dto';
import { CreateGroupDto } from './dto/create-group.dto';
import { UpdateGroupDto } from './dto/update-group.dto';
import { GroupRepository } from './group.repository';

@Injectable()
export class GroupService {
  constructor(
    private readonly groupRepository: GroupRepository,
    private readonly prisma: PrismaService,
  ) {}

  async findAll(opts?: {
    search?: string;
    limit?: number;
    offset?: number;
    sortBy?: string;
    sortOrder?: 'asc' | 'desc';
  }) {
    const { data, total } = await this.groupRepository.findAll(opts);
    const limit = opts?.limit ?? 20;
    const offset = opts?.offset ?? 0;
    return paginatedResponse(data, total, limit, offset);
  }

  async findById(id: string) {
    const group = await this.groupRepository.findById(id);
    if (!group) throw new NotFoundException(`Group ${id} not found`);
    return group;
  }

  create(dto: CreateGroupDto) {
    return this.groupRepository.create(dto);
  }

  async update(id: string, dto: UpdateGroupDto) {
    await this.findById(id);
    return this.groupRepository.update(id, dto);
  }

  async remove(id: string) {
    await this.findById(id);
    return this.groupRepository.delete(id);
  }

  async addMember(groupId: string, dto: AddGroupMemberDto) {
    await this.findById(groupId);
    const userId = await resolveUserId(this.prisma.client, dto.userId);
    const existing = await this.groupRepository.findMember(groupId, userId);
    if (existing)
      throw new ConflictException('User is already a member of this group');
    return this.groupRepository.addMember(groupId, userId);
  }

  async removeMember(groupId: string, userIdOrRef: string) {
    await this.findById(groupId);
    const userId = await resolveUserId(this.prisma.client, userIdOrRef);
    const existing = await this.groupRepository.findMember(groupId, userId);
    if (!existing)
      throw new NotFoundException(
        `User ${userIdOrRef} is not a member of group ${groupId}`,
      );
    return this.groupRepository.removeMember(groupId, userId);
  }
}
