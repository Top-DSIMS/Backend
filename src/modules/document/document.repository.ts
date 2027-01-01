import { Injectable } from '@nestjs/common';
import { buildOrderBy, type SortOrder } from '../../common/dto/pagination.dto';
import { isUuid } from '../../common/utils/uuid.util';
import type { Prisma } from '../../../prisma/generated/client';
import { PrismaService } from '../../prisma/prisma.service';

const DOCUMENT_SORT_FIELDS = ['createdAt', 'name', 'updatedAt'] as const;

const documentWithVersionsSelect = {
  id: true,
  referenceId: true,
  name: true,
  description: true,
  securityLevel: true,
  entityType: true,
  entityId: true,
  isProjectInitiation: true,
  ownerEntityType: true,
  ownerEntityId: true,
  createdAt: true,
  updatedAt: true,
  deletedAt: true,
  versions: {
    select: {
      id: true,
      versionNumber: true,
      fileURL: true,
      fileSize: true,
      storageProvider: true,
      changeNotes: true,
      changedByEntityType: true,
      changedByEntityId: true,
      createdAt: true,
    },
    orderBy: { versionNumber: 'desc' as const },
  },
} as const;

@Injectable()
export class DocumentRepository {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(opts?: {
    entityId?: string;
    limit?: number;
    offset?: number;
    search?: string;
    securityLevel?: string;
    sortBy?: string;
    sortOrder?: SortOrder;
    /** Limits the list to what this trainee may see. */
    visibleTo?: Prisma.DocumentWhereInput;
  }) {
    const where: any = { deletedAt: null };
    if (opts?.visibleTo) where.AND = [opts.visibleTo];
    if (opts?.entityId) where.entityId = opts.entityId;
    if (opts?.securityLevel) where.securityLevel = opts.securityLevel;
    if (opts?.search?.trim()) {
      const term = opts.search.trim();
      where.OR = [
        { name: { contains: term, mode: 'insensitive' } },
        { description: { contains: term, mode: 'insensitive' } },
      ];
    }
    const limit = opts?.limit ?? 20;
    const offset = opts?.offset ?? 0;
    const orderBy = buildOrderBy(
      opts?.sortBy,
      opts?.sortOrder,
      DOCUMENT_SORT_FIELDS,
      'createdAt',
    );
    try {
      const [data, total] = await Promise.all([
        this.prisma.client.document.findMany({
          where,
          select: documentWithVersionsSelect,
          take: limit,
          skip: offset,
          orderBy,
        }),
        this.prisma.client.document.count({ where }),
      ]);
      return { data, total };
    } catch (error) {
      throw error;
    }
  }

  findById(id: string) {
    return this.prisma.client.document.findUnique({
      where: { id },
      select: documentWithVersionsSelect,
    });
  }

  findByRef(referenceId: string) {
    return this.prisma.client.document.findFirst({
      where: { referenceId, deletedAt: null },
      select: {
        id: true,
        referenceId: true,
        ownerEntityId: true,
        versions: { select: { fileURL: true } },
      },
    });
  }

  findByIdOrReferenceId(idOrRef: string) {
    return isUuid(idOrRef)
      ? this.prisma.client.document.findFirst({
          where: { id: idOrRef, deletedAt: null },
          select: documentWithVersionsSelect,
        })
      : this.prisma.client.document.findFirst({
          where: { referenceId: idOrRef, deletedAt: null },
          select: documentWithVersionsSelect,
        });
  }

  findByEntity(
    entityType: string,
    entityId: string,
    visibleTo?: Prisma.DocumentWhereInput,
  ) {
    return this.prisma.client.document.findMany({
      where: {
        entityType,
        entityId,
        deletedAt: null,
        ...(visibleTo ? { AND: [visibleTo] } : {}),
      },
      select: documentWithVersionsSelect,
      orderBy: { createdAt: 'desc' },
    });
  }

  async createWithVersion(data: {
    referenceId: string;
    name: string;
    description?: string;
    securityLevel: string;
    entityType: string;
    entityId: string;
    isProjectInitiation?: boolean;
    ownerEntityType: string;
    ownerEntityId: string;
    fileURL: string;
    fileSize?: number;
    storageProvider: string;
    changeNotes?: string;
  }) {
    return this.prisma.client.$transaction(async (tx) => {
      const doc = await tx.document.create({
        data: {
          referenceId: data.referenceId,
          name: data.name,
          description: data.description,
          securityLevel: data.securityLevel as any,
          entityType: data.entityType,
          entityId: data.entityId,
          isProjectInitiation: data.isProjectInitiation ?? false,
          ownerEntityType: data.ownerEntityType,
          ownerEntityId: data.ownerEntityId,
        },
      });

      await tx.documentVersion.create({
        data: {
          documentId: doc.id,
          versionNumber: 1,
          fileURL: data.fileURL,
          fileSize: data.fileSize,
          storageProvider: data.storageProvider,
          changedByEntityType: data.ownerEntityType,
          changedByEntityId: data.ownerEntityId,
          changeNotes: data.changeNotes,
        },
      });

      return tx.document.findUnique({
        where: { id: doc.id },
        select: documentWithVersionsSelect,
      });
    });
  }

  update(
    id: string,
    data: { name?: string; description?: string; securityLevel?: string },
  ) {
    return this.prisma.client.document.update({
      where: { id },
      data: data as any,
      select: documentWithVersionsSelect,
    });
  }

  softDelete(id: string) {
    return this.prisma.client.document.update({
      where: { id },
      data: { deletedAt: new Date() },
    });
  }

  softDeleteMany(ids: string[]) {
    return this.prisma.client.document.updateMany({
      where: { id: { in: ids } },
      data: { deletedAt: new Date() },
    });
  }

  findManyByRefs(referenceIds: string[]) {
    return this.prisma.client.document.findMany({
      where: { referenceId: { in: referenceIds }, deletedAt: null },
      select: {
        id: true,
        referenceId: true,
        ownerEntityId: true,
        versions: { select: { fileURL: true } },
      },
    });
  }

  upsertShare(data: {
    documentId: string;
    sharedWithType: string;
    sharedWithId: string;
    permission: string;
  }) {
    return this.prisma.client.documentShare.upsert({
      where: {
        documentId_sharedWithType_sharedWithId: {
          documentId: data.documentId,
          sharedWithType: data.sharedWithType,
          sharedWithId: data.sharedWithId,
        },
      },
      create: {
        documentId: data.documentId,
        sharedWithType: data.sharedWithType,
        sharedWithId: data.sharedWithId,
        permission: data.permission as any,
      },
      update: {
        permission: data.permission as any,
      },
    });
  }

  getVersions(documentId: string) {
    return this.prisma.client.documentVersion.findMany({
      where: { documentId },
      orderBy: { versionNumber: 'desc' },
    });
  }

  findVersionById(versionId: string) {
    return this.prisma.client.documentVersion.findUnique({
      where: { id: versionId },
    });
  }

  deleteVersion(versionId: string) {
    return this.prisma.client.documentVersion.delete({
      where: { id: versionId },
    });
  }

  addVersion(data: {
    documentId: string;
    fileURL: string;
    fileSize?: number;
    storageProvider: string;
    changedByEntityType: string;
    changedByEntityId: string;
    changeNotes?: string;
  }) {
    return this.prisma.client.$transaction(async (tx) => {
      const latest = await tx.documentVersion.findFirst({
        where: { documentId: data.documentId },
        orderBy: { versionNumber: 'desc' },
        select: { versionNumber: true },
      });
      const nextVersion = (latest?.versionNumber ?? 0) + 1;
      return tx.documentVersion.create({
        data: {
          documentId: data.documentId,
          versionNumber: nextVersion,
          fileURL: data.fileURL,
          fileSize: data.fileSize,
          storageProvider: data.storageProvider,
          changedByEntityType: data.changedByEntityType,
          changedByEntityId: data.changedByEntityId,
          changeNotes: data.changeNotes,
        },
      });
    });
  }

  // ── Share revoke ──────────────────────────────────────────────────────────

  findShareById(shareId: string) {
    return this.prisma.client.documentShare.findUnique({
      where: { id: shareId },
    });
  }

  deleteShare(shareId: string) {
    return this.prisma.client.documentShare.delete({ where: { id: shareId } });
  }

  findSharesByDocument(documentId: string) {
    return this.prisma.client.documentShare.findMany({ where: { documentId } });
  }

  /**
   * Returns the best share for a user on a document (direct User share or via Group).
   * When multiple shares exist, returns the one with highest permission: EDIT > DOWNLOAD > COMMENT_ONLY > VIEW_ONLY.
   */
  async findShareForUser(
    documentId: string,
    userId: string,
  ): Promise<{ id: string; documentId: string; permission: string } | null> {
    const groupRows = await this.prisma.client.userGroup.findMany({
      where: { userId },
      select: { groupId: true },
    });
    const groupIds = groupRows.map((r) => r.groupId);
    const shares = await this.prisma.client.documentShare.findMany({
      where: {
        documentId,
        OR: [
          { sharedWithType: 'User', sharedWithId: userId },
          ...(groupIds.length > 0
            ? [{ sharedWithType: 'Group', sharedWithId: { in: groupIds } }]
            : []),
        ],
      },
      select: { id: true, documentId: true, permission: true },
    });
    if (shares.length === 0) return null;
    const order: Record<string, number> = {
      EDIT: 4,
      DOWNLOAD: 3,
      COMMENT_ONLY: 2,
      VIEW_ONLY: 1,
    };
    const best = shares.reduce((a, b) =>
      (order[b.permission] ?? 0) > (order[a.permission] ?? 0) ? b : a,
    );
    return best;
  }

  /**
   * Returns document IDs that are shared with the user (direct or via group).
   */
  async findDocumentIdsSharedWithUser(userId: string): Promise<string[]> {
    const groupRows = await this.prisma.client.userGroup.findMany({
      where: { userId },
      select: { groupId: true },
    });
    const groupIds = groupRows.map((r) => r.groupId);
    const shares = await this.prisma.client.documentShare.findMany({
      where: {
        OR: [
          { sharedWithType: 'User', sharedWithId: userId },
          ...(groupIds.length > 0
            ? [{ sharedWithType: 'Group', sharedWithId: { in: groupIds } }]
            : []),
        ],
      },
      select: { documentId: true },
      distinct: ['documentId'],
    });
    return shares.map((s) => s.documentId);
  }

  /**
   * Returns full documents (with versions) that are shared with the user.
   */
  async findDocumentsSharedWithUser(userId: string) {
    const documentIds = await this.findDocumentIdsSharedWithUser(userId);
    if (documentIds.length === 0) return [];
    return this.prisma.client.document.findMany({
      where: { id: { in: documentIds }, deletedAt: null },
      select: documentWithVersionsSelect,
      orderBy: { createdAt: 'desc' },
    });
  }

  // ── Folders ───────────────────────────────────────────────────────────────

  findFolders(entityType: string, entityId: string) {
    return this.prisma.client.documentFolder.findMany({
      where: { entityType, entityId },
      include: { children: true },
      orderBy: { createdAt: 'asc' },
    });
  }

  findFolderById(id: string) {
    return this.prisma.client.documentFolder.findUnique({
      where: { id },
      include: { children: true, parent: true },
    });
  }

  createFolder(data: {
    name: string;
    description?: string;
    entityType: string;
    entityId: string;
    ownerEntityType: string;
    ownerEntityId: string;
    parentId?: string;
  }) {
    return this.prisma.client.documentFolder.create({ data: data as any });
  }

  updateFolder(id: string, data: { name?: string; description?: string }) {
    return this.prisma.client.documentFolder.update({
      where: { id },
      data: data as any,
    });
  }

  deleteFolder(id: string) {
    return this.prisma.client.documentFolder.delete({ where: { id } });
  }
}
