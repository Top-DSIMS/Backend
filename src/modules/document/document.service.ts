import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { Prisma } from '../../../prisma/generated/client';
import storageConfig from '../../config/storage';
import { paginatedResponse } from '../../utils/paginate';
import { PrismaService } from '../../prisma/prisma.service';
import {
  generateReferenceId,
  isPrismaUniqueReferenceIdError,
} from '../../utils/reference-id';
import { resolveUserId } from '../../utils/resolve-user-id';
import { NotificationService } from '../notification/notification.service';
import { PermissionResolverService } from '../permission/permission-resolver.service';
import { StorageReadService } from '../storage/storage-read.service';
import { StorageSaveService } from '../storage/storage-save.service';
import { ParsedFile } from '../storage/storage-utility.service';
import { DocumentRepository } from './document.repository';
import { BulkDeleteDto } from './dto/bulk-delete.dto';
import { CreateDocumentDto } from './dto/create-document.dto';
import { CreateFolderDto } from './dto/create-folder.dto';
import {
  DocumentPermissionType,
  ShareDocumentDto,
} from './dto/share-document.dto';
import { UpdateDocumentDto } from './dto/update-document.dto';
import { UpdateFolderDto } from './dto/update-folder.dto';
import { UploadDocumentDto } from './dto/upload-document.dto';
import { signLocalUploadPublicUrl } from '../storage/local-upload-url.util';
import { Env } from '../../utils/env';

function resolveFileUrl(url: string): string {
  if (storageConfig.storageType === 's3') return url;
  const safePath = url.startsWith('/') ? url : `/${url}`;
  const base = `${storageConfig.local.mediaUrl}${safePath}`;
  const secret = Env.localUploadUrlSecret;
  if (!secret || !safePath.startsWith('/uploads/')) return base;
  try {
    return signLocalUploadPublicUrl(base, secret, Env.localUploadUrlTtlSeconds);
  } catch {
    return base;
  }
}

/** Resolved context for permission check (project/workspace scoped). */
interface EntityContext {
  projectId?: string;
  workspaceId?: string;
}

/**
 * Bundles without an operational role. `staff` stays listed because public
 * sign-up used to grant it, so existing holders are not necessarily employees.
 */
const SELF_REGISTERED_BUNDLES = ['trainee', 'staff'];

@Injectable()
export class DocumentService {
  constructor(
    private readonly documentRepository: DocumentRepository,
    private readonly storageSaveService: StorageSaveService,
    private readonly storageReadService: StorageReadService,
    private readonly notificationService: NotificationService,
    private readonly permissionResolver: PermissionResolverService,
    private readonly prisma: PrismaService,
  ) {}

  /**
   * Resolves entityType + entityId to scope hints for permission checks.
   * DocumentFolder is loaded from DB; other types are treated as polymorphic ids (extension point).
   */
  private async resolveEntityContext(
    entityType: string,
    entityId: string,
  ): Promise<EntityContext | null> {
    const norm = entityType.toLowerCase();
    if (norm === 'project') {
      return { projectId: entityId };
    }
    if (norm === 'task') {
      return {};
    }
    if (norm === 'workspace') {
      return { workspaceId: entityId };
    }
    if (norm === 'documentfolder') {
      const folder = await this.prisma.client.documentFolder.findUnique({
        where: { id: entityId },
        select: { entityType: true, entityId: true },
      });
      return folder
        ? this.resolveEntityContext(folder.entityType, folder.entityId)
        : null;
    }
    if (norm === 'user') {
      return {};
    }
    return {};
  }

  /**
   * Resolves a raw entityId when entityType is omitted (e.g. list by parent id).
   */
  private async resolveEntityIdToContext(
    entityId: string,
  ): Promise<EntityContext | null> {
    const folder = await this.prisma.client.documentFolder.findUnique({
      where: { id: entityId },
      select: { entityType: true, entityId: true },
    });
    if (folder) {
      return this.resolveEntityContext(folder.entityType, folder.entityId);
    }
    const user = await this.prisma.client.user.findUnique({
      where: { id: entityId },
      select: { id: true },
    });
    if (user) return {};
    return {};
  }

  /**
   * Returns the share record if the user has access to the document via share (direct or group); null otherwise.
   */
  private async getShareForUser(
    documentId: string,
    userId: string,
  ): Promise<{ id: string; documentId: string; permission: string } | null> {
    return this.documentRepository.findShareForUser(documentId, userId);
  }

  /**
   * Document filter for accounts that people can register themselves, or null
   * for everyone else. Those bundles hold the same `document:files` actions as
   * the school's staff, so the permission alone would let any of them read every
   * student's identity papers.
   */
  private async ownDocumentsFilter(
    userId: string,
  ): Promise<Prisma.DocumentWhereInput | null> {
    const user = await this.prisma.client.user.findUnique({
      where: { id: userId },
      select: {
        authorityBundle: { select: { slug: true } },
        traineeProfile: {
          select: { id: true, enrollments: { select: { id: true } } },
        },
      },
    });
    const slug = user?.authorityBundle?.slug;
    if (slug && !SELF_REGISTERED_BUNDLES.includes(slug)) return null;

    const profile = user?.traineeProfile;
    return {
      OR: [
        { ownerEntityId: userId },
        {
          entityId: {
            in: [
              userId,
              ...(profile
                ? [profile.id, ...profile.enrollments.map((e) => e.id)]
                : []),
            ],
          },
        },
      ],
    };
  }

  /** Self-registered users may open only documents they own or are about them. */
  private async assertOwnDocument(
    userId: string,
    documentId: string,
  ): Promise<void> {
    const visibleTo = await this.ownDocumentsFilter(userId);
    if (!visibleTo) return;
    const visible = await this.prisma.client.document.findFirst({
      where: { id: documentId, AND: [visibleTo] },
      select: { id: true },
    });
    if (!visible) {
      throw new ForbiddenException('You can only access your own documents');
    }
  }

  private async assertDocumentAccess(
    userId: string,
    action: 'read' | 'create' | 'update' | 'delete' | 'list',
    context: EntityContext | null,
    entityType?: string,
    entityId?: string,
    documentId?: string,
  ): Promise<void> {
    if (entityType?.toLowerCase() === 'user' && entityId === userId) {
      return;
    }
    // When checking access to a specific document, allow via DocumentShare first.
    if (documentId) {
      const share = await this.getShareForUser(documentId, userId);
      if (share) {
        if (action === 'read' || action === 'list') return;
        if (
          action === 'update' &&
          share.permission === DocumentPermissionType.EDIT
        )
          return;
        // delete: never allow via share (fall through to permission check; owner check is in remove())
      }
      await this.assertOwnDocument(userId, documentId);
    }
    const allowed = await this.permissionResolver.checkAccess(
      userId,
      'USER',
      'document:files',
      action,
      {
        ...(context?.workspaceId != null
          ? { workspaceId: context.workspaceId }
          : {}),
        ...(context?.projectId != null ? { projectId: context.projectId } : {}),
      } as {
        id?: string;
        workspaceId?: string;
        projectId?: string;
        [key: string]: unknown;
      },
    );
    if (!allowed) {
      throw new ForbiddenException(
        `You do not have ${action} permission on documents for this entity`,
      );
    }
  }

  async findAll(
    userId: string,
    opts: {
      entityId?: string;
      limit?: number;
      offset?: number;
      search?: string;
      securityLevel?: string;
      sortBy?: string;
      sortOrder?: 'asc' | 'desc';
    },
  ) {
    if (opts.entityId) {
      const context = await this.resolveEntityIdToContext(opts.entityId);
      await this.assertDocumentAccess(userId, 'list', context);
    }
    const visibleTo = (await this.ownDocumentsFilter(userId)) ?? undefined;
    const { data, total } = await this.documentRepository.findAll({
      ...opts,
      visibleTo,
    });
    const limit = opts.limit ?? 20;
    const offset = opts.offset ?? 0;
    return paginatedResponse(
      data.map((d) => this.resolveDocumentUrls(d)),
      total,
      limit,
      offset,
    );
  }

  async findById(idOrRef: string, userId: string) {
    const doc = await this.documentRepository.findByIdOrReferenceId(idOrRef);
    if (!doc) throw new NotFoundException(`Document ${idOrRef} not found`);
    const context = await this.resolveEntityContext(
      doc.entityType,
      doc.entityId,
    );
    await this.assertDocumentAccess(
      userId,
      'read',
      context,
      doc.entityType,
      doc.entityId,
      doc.id,
    );
    return this.resolveDocumentUrls(doc);
  }

  async findByEntity(entityType: string, entityId: string, userId: string) {
    const context = await this.resolveEntityContext(entityType, entityId);
    await this.assertDocumentAccess(
      userId,
      'list',
      context,
      entityType,
      entityId,
    );
    const docs = await this.documentRepository.findByEntity(
      entityType,
      entityId,
      (await this.ownDocumentsFilter(userId)) ?? undefined,
    );
    return docs.map((d) => this.resolveDocumentUrls(d));
  }

  /**
   * Allocates a reference id (sequence + DB uniqueness check) and creates the row.
   * Retries on rare P2002 races on `referenceId`.
   */
  private async createDocumentWithFreshReference(data: {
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
    const maxAttempts = 8;
    for (let attempt = 0; attempt < maxAttempts; attempt++) {
      const referenceId = await generateReferenceId(
        this.prisma.client,
        'document',
        'DOC',
      );
      try {
        return await this.documentRepository.createWithVersion({
          referenceId,
          ...data,
        });
      } catch (e) {
        if (isPrismaUniqueReferenceIdError(e) && attempt < maxAttempts - 1) {
          continue;
        }
        throw e;
      }
    }
    throw new Error('Failed to allocate unique document reference id');
  }

  async create(dto: CreateDocumentDto, userId: string) {
    const context = await this.resolveEntityContext(
      dto.entityType,
      dto.entityId,
    );
    await this.assertDocumentAccess(
      userId,
      'create',
      context,
      dto.entityType,
      dto.entityId,
    );
    await this.assertMayReferenceFile(dto.fileUrl, userId);
    const doc = await this.createDocumentWithFreshReference({
      name: dto.name,
      description: dto.description,
      securityLevel: dto.securityLevel ?? 'INTERNAL',
      entityType: dto.entityType,
      entityId: dto.entityId,
      ownerEntityType: 'User',
      ownerEntityId: userId,
      fileURL: dto.fileUrl,
      storageProvider: storageConfig.storageType,
    });
    return doc ? this.resolveDocumentUrls(doc) : doc;
  }

  /**
   * A file already in our storage may be registered again only by a user who
   * can open it; otherwise a copied URL would grant access to the file.
   */
  async assertMayReferenceFile(fileUrl: string, userId: string) {
    const key = this.storageReadService.keyFromUrl(fileUrl);
    if (!key) return;
    const visibleTo = await this.ownDocumentsFilter(userId);
    if (!visibleTo) return;
    const known = await this.prisma.client.documentVersion.findFirst({
      where: {
        fileURL: { endsWith: `/${key}` },
        document: { deletedAt: null, AND: [visibleTo] },
      },
      select: { id: true },
    });
    if (!known) {
      throw new ForbiddenException('You can only use files you uploaded');
    }
  }

  /** Opens the latest (or the named) version for download. */
  async download(idOrRef: string, userId: string, versionId?: string) {
    const doc = await this.findById(idOrRef, userId);
    const versions = await this.documentRepository.getVersions(doc.id);
    const version = versionId
      ? versions.find((v) => v.id === versionId)
      : versions.reduce<(typeof versions)[number] | undefined>(
          (latest, v) =>
            !latest || v.versionNumber > latest.versionNumber ? v : latest,
          undefined,
        );
    if (!version) throw new NotFoundException('Document version not found');
    const file = await this.storageReadService.open(version.fileURL);
    return { file, fileName: doc.name || doc.referenceId };
  }

  async upload(files: ParsedFile[], dto: UploadDocumentDto, userId: string) {
    const context = await this.resolveEntityContext(
      dto.entityType,
      dto.entityId,
    );
    await this.assertDocumentAccess(
      userId,
      'create',
      context,
      dto.entityType,
      dto.entityId,
    );
    if (!files?.length) throw new BadRequestException('No file was uploaded');
    const category = dto.category || 'general';
    const results = [];

    for (const file of files) {
      const fileURL = await this.storageSaveService.executeWithPath(
        file,
        dto.entityType,
        dto.entityId,
        category,
      );

      const doc = await this.createDocumentWithFreshReference({
        name: dto.name ?? file.originalname,
        description: dto.description,
        securityLevel: dto.securityLevel ?? 'INTERNAL',
        entityType: dto.entityType,
        entityId: dto.entityId,
        isProjectInitiation: dto.isProjectInitiation ?? false,
        ownerEntityType: 'User',
        ownerEntityId: userId,
        fileURL,
        fileSize: file.size,
        storageProvider: storageConfig.storageType,
      });

      if (doc) results.push(this.resolveDocumentUrls(doc));
    }

    return results;
  }

  async update(idOrRef: string, dto: UpdateDocumentDto, userId: string) {
    const doc = await this.findById(idOrRef, userId);
    const context = await this.resolveEntityContext(
      (doc as any).entityType,
      (doc as any).entityId,
    );
    await this.assertDocumentAccess(
      userId,
      'update',
      context,
      (doc as any).entityType,
      (doc as any).entityId,
      (doc as any).id,
    );
    const updated = await this.documentRepository.update(
      (doc as any).id,
      dto as any,
    );
    return this.resolveDocumentUrls(updated);
  }

  async remove(idOrRef: string, userId: string) {
    const doc = await this.findById(idOrRef, userId);
    const context = await this.resolveEntityContext(
      (doc as any).entityType,
      (doc as any).entityId,
    );
    await this.assertDocumentAccess(
      userId,
      'delete',
      context,
      (doc as any).entityType,
      (doc as any).entityId,
      (doc as any).id,
    );
    if ((doc as any).ownerEntityId !== userId) {
      throw new ForbiddenException(
        'Only the document owner can delete this document',
      );
    }
    return this.documentRepository.softDelete((doc as any).id);
  }

  async deleteByRef(referenceId: string, userId: string) {
    const doc = await this.documentRepository.findByRef(referenceId);
    if (!doc) throw new NotFoundException(`Document ${referenceId} not found`);
    if (doc.ownerEntityId !== userId) {
      throw new ForbiddenException('Not authorized to delete this document');
    }
    return this.documentRepository.softDelete(doc.id);
  }

  async bulkDelete(dto: BulkDeleteDto, userId: string) {
    const docs = await this.documentRepository.findManyByRefs(dto.referenceIds);
    if (docs.length === 0) {
      throw new NotFoundException(
        'No documents found for the provided referenceIds',
      );
    }

    const unauthorized = docs.filter((d) => d.ownerEntityId !== userId);
    if (unauthorized.length > 0) {
      throw new ForbiddenException(
        `Not authorized to delete ${unauthorized.length} document(s)`,
      );
    }

    const ids = docs.map((d) => d.id);
    await this.documentRepository.softDeleteMany(ids);
    return { deletedCount: ids.length, deletedIds: ids };
  }

  async shareDocument(id: string, dto: ShareDocumentDto, userId: string) {
    const doc = await this.findById(id, userId);
    if (doc.ownerEntityId !== userId) {
      throw new ForbiddenException('Only the document owner can manage shares');
    }
    const isUserShare = dto.sharedWithType?.toLowerCase() === 'user';
    const sharedWithId = isUserShare
      ? await resolveUserId(this.prisma.client, dto.sharedWithId)
      : dto.sharedWithId;
    const share = await this.documentRepository.upsertShare({
      documentId: id,
      sharedWithType: dto.sharedWithType,
      sharedWithId,
      permission: dto.permission,
    });

    // Notify the recipient if sharing with a User
    if (isUserShare) {
      await this.notificationService.dispatch({
        recipientId: sharedWithId,
        senderId: userId,
        title: 'Document Shared with You',
        content: `A document "${doc.name}" has been shared with you (${dto.permission} access).`,
        entityType: 'Document',
        entityId: id,
      });
    }

    return share;
  }

  async getVersions(id: string, userId: string) {
    await this.findById(id, userId);
    const versions = await this.documentRepository.getVersions(id);
    return versions.map((v) => ({
      ...v,
      fileURL: resolveFileUrl(v.fileURL),
    }));
  }

  async addVersion(
    id: string,
    file: ParsedFile,
    userId: string,
    changeNotes?: string,
  ) {
    const doc = (await this.findById(id, userId)) as {
      entityType: string;
      entityId: string;
      id: string;
      [k: string]: unknown;
    };
    const context = await this.resolveEntityContext(
      doc.entityType,
      doc.entityId,
    );
    await this.assertDocumentAccess(
      userId,
      'update',
      context,
      doc.entityType,
      doc.entityId,
      doc.id,
    );

    const fileURL = await this.storageSaveService.executeWithPath(
      file,
      doc.entityType,
      doc.entityId,
      'versions',
    );

    return this.documentRepository.addVersion({
      documentId: id,
      fileURL,
      fileSize: file.size,
      storageProvider: storageConfig.storageType,
      changedByEntityType: 'User',
      changedByEntityId: userId,
      changeNotes,
    });
  }

  private resolveDocumentUrls<T extends { versions?: { fileURL: string }[] }>(
    doc: T,
  ): T {
    if (!doc.versions) return doc;
    return {
      ...doc,
      versions: doc.versions.map((v) => ({
        ...v,
        fileURL: resolveFileUrl(v.fileURL),
      })),
    };
  }

  // ── Share revoke ──────────────────────────────────────────────────────────

  async getSharesByDocument(documentId: string, userId: string) {
    await this.findById(documentId, userId);
    return this.documentRepository.findSharesByDocument(documentId);
  }

  /**
   * Returns documents shared with the current user (direct or via group). No entity/workspace permission required.
   */
  async findSharedWithMe(userId: string) {
    const docs =
      await this.documentRepository.findDocumentsSharedWithUser(userId);
    return docs.map((d) => this.resolveDocumentUrls(d));
  }

  async revokeShare(documentId: string, shareId: string, userId: string) {
    const doc = await this.findById(documentId, userId);
    if ((doc as any).ownerEntityId !== userId) {
      throw new ForbiddenException('Only the document owner can revoke shares');
    }
    const share = await this.documentRepository.findShareById(shareId);
    if (!share || share.documentId !== documentId) {
      throw new NotFoundException(
        `Share ${shareId} not found on document ${documentId}`,
      );
    }
    return this.documentRepository.deleteShare(shareId);
  }

  // ── Folders ───────────────────────────────────────────────────────────────

  async getFolders(entityType: string, entityId: string, userId: string) {
    const context = await this.resolveEntityContext(entityType, entityId);
    await this.assertDocumentAccess(
      userId,
      'list',
      context,
      entityType,
      entityId,
    );
    return this.documentRepository.findFolders(entityType, entityId);
  }

  async getFolderById(id: string, userId: string) {
    const folder = await this.documentRepository.findFolderById(id);
    if (!folder) throw new NotFoundException(`Folder ${id} not found`);
    const context = await this.resolveEntityContext(
      folder.entityType,
      folder.entityId,
    );
    await this.assertDocumentAccess(
      userId,
      'read',
      context,
      folder.entityType,
      folder.entityId,
    );
    return folder;
  }

  async createFolder(dto: CreateFolderDto, userId: string) {
    const context = await this.resolveEntityContext(
      dto.entityType,
      dto.entityId,
    );
    await this.assertDocumentAccess(
      userId,
      'create',
      context,
      dto.entityType,
      dto.entityId,
    );
    return this.documentRepository.createFolder({
      name: dto.name,
      description: dto.description,
      entityType: dto.entityType,
      entityId: dto.entityId,
      ownerEntityType: 'User',
      ownerEntityId: userId,
      parentId: dto.parentId,
    });
  }

  async updateFolder(id: string, dto: UpdateFolderDto, userId: string) {
    await this.getFolderById(id, userId);
    return this.documentRepository.updateFolder(id, dto);
  }

  async deleteFolder(id: string, userId: string) {
    await this.getFolderById(id, userId);
    return this.documentRepository.deleteFolder(id);
  }

  // ── Document Versions ─────────────────────────────────────────────────────

  async getDocumentVersion(
    documentId: string,
    versionId: string,
    userId: string,
  ) {
    await this.findById(documentId, userId);
    const version = await this.documentRepository.findVersionById(versionId);
    if (!version || version.documentId !== documentId) {
      throw new NotFoundException(
        `Version ${versionId} not found on document ${documentId}`,
      );
    }
    return { ...version, fileURL: resolveFileUrl(version.fileURL) };
  }

  async deleteDocumentVersion(
    documentId: string,
    versionId: string,
    userId: string,
  ) {
    await this.getDocumentVersion(documentId, versionId, userId);
    return this.documentRepository.deleteVersion(versionId);
  }
}
