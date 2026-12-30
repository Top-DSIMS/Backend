import { ForbiddenException, NotFoundException } from '@nestjs/common';
import {
  ContentPublishStatus,
  LearningMaterialKind,
} from '../../../../prisma/generated/client';
import { ResourceService } from '../../../../src/modules/learning/resources/resource.service';
import { LearningAccessService } from '../../../../src/modules/learning/shared/learning-access.service';
import { PrismaService } from '../../../../src/prisma/prisma.service';

jest.mock('../../../../src/utils/reference-id', () => ({
  generateReferenceId: jest.fn().mockResolvedValue('SYN-RES-00099'),
}));

function makeAccess(visible = true) {
  return {
    requireTraineeLearningContext: jest.fn().mockResolvedValue({
      traineeProfileId: 'tp-1',
      userId: 'u1',
      status: 'WAITING_FOR_CLASS',
      licenseCategory: 'AUTO',
      licenseClass: 'B',
      enrollmentId: 'enr-1',
    }),
    isResourceVisible: jest.fn().mockReturnValue(visible),
  } as unknown as LearningAccessService;
}

describe('ResourceService', () => {
  it('creates a resource owned by the theory teacher', async () => {
    const resourceLibraryItem = {
      create: jest.fn().mockResolvedValue({ id: 'r1' }),
    };
    const prisma = {
      client: { resourceLibraryItem },
    } as unknown as PrismaService;
    const service = new ResourceService(prisma, makeAccess());

    await service.create(
      {
        title: 'Waiting intro',
        materialKind: LearningMaterialKind.INTRO_CARD,
        licenseCategory: 'AUTO' as never,
        fileUrl: 'https://cdn.example.com/intro.pdf',
      },
      'teacher-1',
    );

    expect(resourceLibraryItem.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          referenceId: 'SYN-RES-00099',
          createdById: 'teacher-1',
          materialKind: LearningMaterialKind.INTRO_CARD,
          downloadable: true,
        }),
      }),
    );
  });

  it('filters listed resources for waiting trainees', async () => {
    const rows = [
      { id: 'r1', materialKind: LearningMaterialKind.INTRO_CARD },
      { id: 'r2', materialKind: LearningMaterialKind.OFFICIAL_THEORY },
    ];
    const resourceLibraryItem = {
      findMany: jest.fn().mockResolvedValue(rows),
    };
    const access = makeAccess();
    (access.isResourceVisible as jest.Mock)
      .mockReturnValueOnce(true)
      .mockReturnValueOnce(false);
    const prisma = {
      client: { resourceLibraryItem },
    } as unknown as PrismaService;
    const service = new ResourceService(prisma, access);

    const result = await service.list({
      includeUnpublished: false,
      traineeUserId: 'u1',
    });

    expect(result).toEqual([rows[0]]);
  });

  it('returns download metadata when downloadable', async () => {
    const resource = {
      id: 'r1',
      title: 'Tip',
      status: ContentPublishStatus.PUBLISHED,
      downloadable: true,
      offlineFileUrl: 'https://cdn.example.com/tip.pdf',
      fileUrl: 'https://cdn.example.com/tip.pdf',
      materialKind: LearningMaterialKind.THEORY_TIP,
    };
    const resourceLibraryItem = {
      findUnique: jest.fn().mockResolvedValue(resource),
    };
    const prisma = {
      client: {
        resourceLibraryItem,
        traineeProfile: {
          findUnique: jest.fn().mockResolvedValue({ id: 'tp-1' }),
        },
        resourceProgress: { upsert: jest.fn().mockResolvedValue({}) },
      },
    } as unknown as PrismaService;
    const service = new ResourceService(prisma, makeAccess(true));

    await expect(service.getDownload('r1', 'u1', false)).resolves.toEqual({
      resourceId: 'r1',
      title: 'Tip',
      downloadUrl: 'https://cdn.example.com/tip.pdf',
      materialKind: LearningMaterialKind.THEORY_TIP,
    });
  });

  it('denies download when resource is not visible or not downloadable', async () => {
    const resourceLibraryItem = {
      findUnique: jest.fn().mockResolvedValue({
        id: 'r1',
        title: 'Hidden',
        status: ContentPublishStatus.PUBLISHED,
        downloadable: false,
        offlineFileUrl: null,
        fileUrl: null,
        materialKind: LearningMaterialKind.INTRO_CARD,
      }),
    };
    const prisma = {
      client: {
        resourceLibraryItem,
        traineeProfile: {
          findUnique: jest.fn().mockResolvedValue({ id: 'tp-1' }),
        },
        resourceProgress: { upsert: jest.fn().mockResolvedValue({}) },
      },
    } as unknown as PrismaService;
    const service = new ResourceService(prisma, makeAccess(false));

    await expect(service.getDownload('r1', 'u1', false)).rejects.toBeInstanceOf(
      ForbiddenException,
    );
  });

  it('throws when resource is missing', async () => {
    const resourceLibraryItem = {
      findUnique: jest.fn().mockResolvedValue(null),
    };
    const prisma = {
      client: { resourceLibraryItem },
    } as unknown as PrismaService;
    const service = new ResourceService(prisma, makeAccess());

    await expect(service.getById('missing', 'u1', true)).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });
});
