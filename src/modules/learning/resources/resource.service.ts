import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  ContentPublishStatus,
  LearningMaterialKind,
  Prisma,
} from '../../../../prisma/generated/client';
import { PrismaService } from '../../../prisma/prisma.service';
import { generateReferenceId } from '../../../utils/reference-id';
import { licenseClassForCategory } from '../../enrollment/shared/enrollment.constants';
import { RESOURCE_REFERENCE_PREFIX } from '../shared/learning.constants';
import { LearningAccessService } from '../shared/learning-access.service';
import { CreateResourceDto } from './dto/create-resource.dto';
import { UpdateResourceDto } from './dto/update-resource.dto';

@Injectable()
export class ResourceService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: LearningAccessService,
  ) {}

  async create(dto: CreateResourceDto, createdById: string) {
    const referenceId = await generateReferenceId(
      this.prisma.client,
      'resourceLibraryItem',
      RESOURCE_REFERENCE_PREFIX,
    );
    const licenseCategory = dto.licenseCategory ?? null;
    const licenseClass =
      dto.licenseClass ??
      (licenseCategory ? licenseClassForCategory(licenseCategory) : null);

    return this.prisma.client.resourceLibraryItem.create({
      data: {
        referenceId,
        title: dto.title,
        topic: dto.topic,
        licenseCategory,
        licenseClass,
        language: dto.language ?? 'en',
        fileUrl: dto.fileUrl,
        documentId: dto.documentId,
        offlineFileUrl: dto.offlineFileUrl ?? dto.fileUrl,
        downloadable: dto.downloadable ?? true,
        materialKind: dto.materialKind,
        availableFromStatus: dto.availableFromStatus,
        audienceStatuses: dto.audienceStatuses ?? [],
        status: dto.status ?? ContentPublishStatus.PUBLISHED,
        createdById,
      },
    });
  }

  async update(id: string, dto: UpdateResourceDto) {
    await this.requireResource(id);
    return this.prisma.client.resourceLibraryItem.update({
      where: { id },
      data: {
        title: dto.title,
        topic: dto.topic,
        licenseCategory: dto.licenseCategory,
        licenseClass: dto.licenseClass,
        language: dto.language,
        fileUrl: dto.fileUrl,
        documentId: dto.documentId,
        offlineFileUrl: dto.offlineFileUrl,
        downloadable: dto.downloadable,
        materialKind: dto.materialKind,
        availableFromStatus: dto.availableFromStatus,
        audienceStatuses: dto.audienceStatuses,
        status: dto.status,
      },
    });
  }

  async list(params: {
    includeUnpublished: boolean;
    traineeUserId?: string;
    materialKind?: LearningMaterialKind;
  }) {
    const where: Prisma.ResourceLibraryItemWhereInput = {
      ...(params.includeUnpublished
        ? {}
        : { status: ContentPublishStatus.PUBLISHED }),
      ...(params.materialKind ? { materialKind: params.materialKind } : {}),
    };

    const rows = await this.prisma.client.resourceLibraryItem.findMany({
      where,
      orderBy: { createdAt: 'desc' },
    });

    if (params.includeUnpublished || !params.traineeUserId) {
      return rows;
    }

    const ctx = await this.access.requireTraineeLearningContext(
      params.traineeUserId,
    );
    return rows.filter((row) => this.access.isResourceVisible(ctx, row));
  }

  async getById(id: string, userId: string, canManage: boolean) {
    const resource = await this.requireResource(id);
    if (!canManage) {
      if (resource.status !== ContentPublishStatus.PUBLISHED) {
        throw new NotFoundException('Resource not found');
      }
      const trainee = await this.prisma.client.traineeProfile.findUnique({
        where: { userId },
        select: { id: true },
      });
      if (trainee) {
        const ctx = await this.access.requireTraineeLearningContext(userId);
        if (!this.access.isResourceVisible(ctx, resource)) {
          throw new ForbiddenException(
            'Resource is not available for your enrollment status',
          );
        }
        await this.recordProgress(userId, resource.id, false);
      }
    }
    return resource;
  }

  async getDownload(id: string, userId: string, canManage: boolean) {
    const resource = await this.getById(id, userId, canManage);
    const url = resource.offlineFileUrl || resource.fileUrl;
    if (!resource.downloadable || !url) {
      throw new ForbiddenException('No downloadable file for this resource');
    }
    if (!canManage) {
      const trainee = await this.prisma.client.traineeProfile.findUnique({
        where: { userId },
        select: { id: true },
      });
      if (trainee) {
        await this.recordProgress(userId, resource.id, true);
      }
    }
    return {
      resourceId: resource.id,
      title: resource.title,
      downloadUrl: url,
      materialKind: resource.materialKind,
    };
  }

  async complete(id: string, userId: string) {
    const resource = await this.getById(id, userId, false);
    await this.recordProgress(userId, resource.id, false, true);
    return { resourceId: resource.id, completed: true };
  }

  async myProgress(userId: string) {
    const ctx = await this.access.requireTraineeLearningContext(userId);
    return this.prisma.client.resourceProgress.findMany({
      where: { traineeProfileId: ctx.traineeProfileId },
      include: {
        resource: {
          select: {
            id: true,
            title: true,
            materialKind: true,
            downloadable: true,
          },
        },
      },
      orderBy: { accessedAt: 'desc' },
    });
  }

  private async recordProgress(
    userId: string,
    resourceId: string,
    downloaded: boolean,
    completed = false,
  ) {
    const ctx = await this.access.requireTraineeLearningContext(userId);
    const now = new Date();
    await this.prisma.client.resourceProgress.upsert({
      where: {
        resourceId_traineeProfileId: {
          resourceId,
          traineeProfileId: ctx.traineeProfileId,
        },
      },
      update: {
        accessedAt: now,
        ...(downloaded ? { downloadedAt: now } : {}),
        ...(completed ? { completedAt: now } : {}),
      },
      create: {
        resourceId,
        traineeProfileId: ctx.traineeProfileId,
        accessedAt: now,
        downloadedAt: downloaded ? now : undefined,
        completedAt: completed ? now : undefined,
      },
    });
  }

  async archive(id: string) {
    await this.requireResource(id);
    return this.prisma.client.resourceLibraryItem.update({
      where: { id },
      data: { status: ContentPublishStatus.ARCHIVED },
    });
  }

  private async requireResource(id: string) {
    const resource = await this.prisma.client.resourceLibraryItem.findUnique({
      where: { id },
    });
    if (!resource) throw new NotFoundException('Resource not found');
    return resource;
  }
}
