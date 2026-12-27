import { NotFoundException } from '@nestjs/common';
import { ContentPublishStatus } from '../../../../prisma/generated/client';
import { LessonService } from '../../../../src/modules/learning/content/lesson.service';
import { ModuleService } from '../../../../src/modules/learning/content/module.service';
import { LearningAccessService } from '../../../../src/modules/learning/shared/learning-access.service';
import { PrismaService } from '../../../../src/prisma/prisma.service';

jest.mock('../../../../src/utils/reference-id', () => ({
  generateReferenceId: jest
    .fn()
    .mockResolvedValueOnce('SYN-MOD-00001')
    .mockResolvedValueOnce('SYN-LSN-00001'),
}));

function makeAccess() {
  return {
    requireTraineeLearningContext: jest.fn(),
    assertMaterialKindAccess: jest.fn(),
    assertCategoryMatch: jest.fn(),
  } as unknown as LearningAccessService;
}

describe('ModuleService', () => {
  function makePrisma() {
    const module = {
      create: jest.fn(),
      findUnique: jest.fn(),
      findMany: jest.fn(),
      aggregate: jest.fn(),
      update: jest.fn(),
    };
    const prisma = {
      client: {
        module,
        course: { findFirst: jest.fn() },
      },
    };
    return { prisma, module };
  }

  it('appends modules after the current maximum sort order', async () => {
    const { prisma, module } = makePrisma();
    (prisma.client.course.findFirst as jest.Mock).mockResolvedValue({
      id: 'c1',
      status: 'PUBLISHED',
    });
    module.aggregate.mockResolvedValue({ _max: { sortOrder: 4 } });
    module.create.mockResolvedValue({ id: 'm1' });
    const service = new ModuleService(prisma as unknown as PrismaService);

    await service.create('c1', { title: 'Road signs' });

    expect(module.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          courseId: 'c1',
          sortOrder: 5,
          status: ContentPublishStatus.DRAFT,
        }),
      }),
    );
  });

  it('rejects modules for an unknown course', async () => {
    const { prisma, module } = makePrisma();
    (prisma.client.course.findFirst as jest.Mock).mockResolvedValue(null);
    const service = new ModuleService(prisma as unknown as PrismaService);

    await expect(
      service.create('missing', { title: 'Road signs' }),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(module.create).not.toHaveBeenCalled();
  });

  it('returns only published modules to trainees', async () => {
    const { prisma, module } = makePrisma();
    (prisma.client.course.findFirst as jest.Mock).mockResolvedValue({
      id: 'c1',
      status: ContentPublishStatus.PUBLISHED,
    });
    module.findMany.mockResolvedValue([]);
    const service = new ModuleService(prisma as unknown as PrismaService);

    await service.list('c1', false);

    expect(module.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          status: ContentPublishStatus.PUBLISHED,
        }),
      }),
    );
  });

  it('hides modules of a draft course from trainees', async () => {
    const { prisma } = makePrisma();
    (prisma.client.course.findFirst as jest.Mock).mockResolvedValue({
      id: 'c1',
      status: ContentPublishStatus.DRAFT,
    });
    const service = new ModuleService(prisma as unknown as PrismaService);

    await expect(service.list('c1', false)).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('updates ordering for staff', async () => {
    const { prisma, module } = makePrisma();
    module.findUnique.mockResolvedValue({
      id: 'm1',
      course: { deletedAt: null },
    });
    module.update.mockResolvedValue({ id: 'm1' });
    const service = new ModuleService(prisma as unknown as PrismaService);

    await service.update('m1', { sortOrder: 2 });

    expect(module.update).toHaveBeenCalledWith({
      where: { id: 'm1' },
      data: { title: undefined, sortOrder: 2, status: undefined },
    });
  });
});

describe('LessonService', () => {
  function makePrisma() {
    const lesson = {
      create: jest.fn(),
      findFirst: jest.fn(),
      findUnique: jest.fn(),
      findMany: jest.fn(),
      aggregate: jest.fn(),
      update: jest.fn(),
    };
    const module = {
      findUnique: jest.fn(),
    };
    const prisma = { client: { lesson, module } };
    return { prisma, lesson, module };
  }

  it('inherits module status and language when creating a lesson', async () => {
    const { prisma, lesson, module } = makePrisma();
    module.findUnique.mockResolvedValue({
      id: 'm1',
      status: ContentPublishStatus.PUBLISHED,
      course: {
        id: 'c1',
        status: ContentPublishStatus.PUBLISHED,
        language: 'am',
        deletedAt: null,
      },
    });
    lesson.aggregate.mockResolvedValue({ _max: { sortOrder: null } });
    lesson.create.mockResolvedValue({ id: 'l1' });
    const service = new LessonService(
      prisma as unknown as PrismaService,
      makeAccess(),
    );

    await service.create('m1', { title: 'Signals', body: 'Stop means stop' });

    expect(lesson.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          moduleId: 'm1',
          sortOrder: 0,
          contentType: 'text',
          language: 'am',
          status: ContentPublishStatus.PUBLISHED,
        }),
      }),
    );
  });

  it('returns only published lessons to trainees', async () => {
    const { prisma, lesson, module } = makePrisma();
    module.findUnique.mockResolvedValue({
      id: 'm1',
      status: ContentPublishStatus.PUBLISHED,
      course: {
        id: 'c1',
        status: ContentPublishStatus.PUBLISHED,
        language: 'en',
        deletedAt: null,
      },
    });
    lesson.findMany.mockResolvedValue([]);
    const service = new LessonService(
      prisma as unknown as PrismaService,
      makeAccess(),
    );

    await service.list('m1', false);

    expect(lesson.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          status: ContentPublishStatus.PUBLISHED,
        }),
      }),
    );
  });

  it('hides lessons of a draft module from trainees', async () => {
    const { prisma, module } = makePrisma();
    module.findUnique.mockResolvedValue({
      id: 'm1',
      status: ContentPublishStatus.DRAFT,
      course: {
        id: 'c1',
        status: ContentPublishStatus.PUBLISHED,
        language: 'en',
        deletedAt: null,
      },
    });
    const service = new LessonService(
      prisma as unknown as PrismaService,
      makeAccess(),
    );

    await expect(service.list('m1', false)).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('hides an unpublished lesson from trainees by id', async () => {
    const { prisma, lesson } = makePrisma();
    lesson.findFirst.mockResolvedValue({
      id: 'l1',
      module: {
        status: ContentPublishStatus.PUBLISHED,
        course: { id: 'c1', status: ContentPublishStatus.DRAFT },
      },
    });
    const service = new LessonService(
      prisma as unknown as PrismaService,
      makeAccess(),
    );

    await expect(service.getById('l1', false)).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('hides lessons belonging to a soft-deleted course by id', async () => {
    const { prisma, lesson } = makePrisma();
    lesson.findFirst.mockResolvedValue({
      id: 'l1',
      module: {
        status: ContentPublishStatus.PUBLISHED,
        course: {
          id: 'c1',
          status: ContentPublishStatus.PUBLISHED,
          deletedAt: new Date(),
        },
      },
    });
    const service = new LessonService(
      prisma as unknown as PrismaService,
      makeAccess(),
    );

    await expect(service.getById('l1', true)).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });
});
