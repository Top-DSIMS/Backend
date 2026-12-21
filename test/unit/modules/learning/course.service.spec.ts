import { NotFoundException } from '@nestjs/common';
import {
  ContentPublishStatus,
  LicenseCategory,
} from '../../../../prisma/generated/client';
import { CourseService } from '../../../../src/modules/learning/courses/course.service';
import { LearningAccessService } from '../../../../src/modules/learning/shared/learning-access.service';
import { PrismaService } from '../../../../src/prisma/prisma.service';

jest.mock('../../../../src/utils/reference-id', () => ({
  generateReferenceId: jest.fn().mockResolvedValue('SYN-CRS-00001'),
}));

function makeAccess() {
  return {
    requireTraineeLearningContext: jest.fn(),
    assertMaterialKindAccess: jest.fn(),
    assertCategoryMatch: jest.fn(),
  } as unknown as LearningAccessService;
}

function makePrisma() {
  const course = {
    create: jest.fn(),
    findFirst: jest.fn(),
    findMany: jest.fn(),
    count: jest.fn(),
    update: jest.fn(),
  };
  const prisma = {
    client: {
      course,
      $transaction: jest.fn((ops: Promise<unknown>[]) => Promise.all(ops)),
    },
  };
  return { prisma, course };
}

describe('CourseService', () => {
  it('creates a draft course with a generated reference id', async () => {
    const { prisma, course } = makePrisma();
    course.create.mockResolvedValue({ id: 'c1' });
    const service = new CourseService(
      prisma as unknown as PrismaService,
      makeAccess(),
    );

    await service.create({
      title: 'Theory of Driving',
      licenseCategory: LicenseCategory.AUTO,
      language: 'am',
    });

    expect(course.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          referenceId: 'SYN-CRS-00001',
          title: 'Theory of Driving',
          language: 'am',
          licenseCategory: LicenseCategory.AUTO,
          status: ContentPublishStatus.DRAFT,
        }),
      }),
    );
  });

  it('publishes a course', async () => {
    const { prisma, course } = makePrisma();
    course.findFirst.mockResolvedValue({ id: 'c1' });
    course.update.mockResolvedValue({ id: 'c1', status: 'PUBLISHED' });
    const service = new CourseService(
      prisma as unknown as PrismaService,
      makeAccess(),
    );

    await service.publish('c1');

    expect(course.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'c1' },
        data: { status: ContentPublishStatus.PUBLISHED },
      }),
    );
  });

  it('unpublishes back to draft', async () => {
    const { prisma, course } = makePrisma();
    course.findFirst.mockResolvedValue({ id: 'c1' });
    course.update.mockResolvedValue({ id: 'c1' });
    const service = new CourseService(
      prisma as unknown as PrismaService,
      makeAccess(),
    );

    await service.unpublish('c1');

    expect(course.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: { status: ContentPublishStatus.DRAFT },
      }),
    );
  });

  it('throws NotFound when publishing an unknown course', async () => {
    const { prisma, course } = makePrisma();
    course.findFirst.mockResolvedValue(null);
    const service = new CourseService(
      prisma as unknown as PrismaService,
      makeAccess(),
    );

    await expect(service.publish('missing')).rejects.toBeInstanceOf(
      NotFoundException,
    );
    expect(course.update).not.toHaveBeenCalled();
  });

  it('forces published-only listing for trainees', async () => {
    const { prisma, course } = makePrisma();
    course.findMany.mockResolvedValue([]);
    course.count.mockResolvedValue(0);
    const service = new CourseService(
      prisma as unknown as PrismaService,
      makeAccess(),
    );

    await service.list(
      { status: ContentPublishStatus.DRAFT, limit: 10, offset: 0 },
      false,
    );

    expect(course.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          status: ContentPublishStatus.PUBLISHED,
        }),
      }),
    );
  });

  it('lets staff filter by draft status', async () => {
    const { prisma, course } = makePrisma();
    course.findMany.mockResolvedValue([]);
    course.count.mockResolvedValue(0);
    const service = new CourseService(
      prisma as unknown as PrismaService,
      makeAccess(),
    );

    await service.list(
      { status: ContentPublishStatus.DRAFT, limit: 10, offset: 0 },
      true,
    );

    expect(course.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          status: ContentPublishStatus.DRAFT,
        }),
      }),
    );
  });

  it('hides unpublished courses from trainees', async () => {
    const { prisma, course } = makePrisma();
    course.findFirst.mockResolvedValue(null);
    const service = new CourseService(
      prisma as unknown as PrismaService,
      makeAccess(),
    );

    await expect(service.getById('c1', false)).rejects.toBeInstanceOf(
      NotFoundException,
    );
    expect(course.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          status: ContentPublishStatus.PUBLISHED,
        }),
      }),
    );
  });
});
