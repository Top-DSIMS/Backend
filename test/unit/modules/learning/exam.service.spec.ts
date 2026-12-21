import { NotFoundException } from '@nestjs/common';
import {
  ContentPublishStatus,
  LicenseCategory,
  LicenseClass,
} from '../../../../prisma/generated/client';
import { ExamService } from '../../../../src/modules/learning/exams/exam.service';
import { LearningAccessService } from '../../../../src/modules/learning/shared/learning-access.service';
import { PrismaService } from '../../../../src/prisma/prisma.service';

jest.mock('../../../../src/utils/reference-id', () => ({
  generateReferenceId: jest.fn().mockResolvedValue('SYN-EXM-00001'),
}));

function makeAccess() {
  return {
    requireTraineeLearningContext: jest.fn(),
    assertMockExamAccess: jest.fn(),
    assertCategoryMatch: jest.fn(),
  } as unknown as LearningAccessService;
}

function makePrisma() {
  const exam = {
    create: jest.fn(),
    findMany: jest.fn(),
    findFirst: jest.fn(),
    findUnique: jest.fn(),
    count: jest.fn(),
    update: jest.fn(),
  };
  const course = { findFirst: jest.fn() };
  const client = {
    exam,
    course,
    $transaction: jest.fn((ops: Promise<unknown>[]) => Promise.all(ops)),
  };
  return { prisma: { client } as unknown as PrismaService, exam, course };
}

describe('ExamService', () => {
  it('creates a draft exam with default passThreshold 70 and reference id', async () => {
    const { prisma, exam, course } = makePrisma();
    course.findFirst.mockResolvedValue({ id: 'c1' });
    exam.create.mockResolvedValue({ id: 'e1' });

    const service = new ExamService(prisma, makeAccess());
    await service.create({
      title: 'Class B Mock Exam',
      courseId: 'c1',
      licenseCategory: LicenseCategory.AUTO,
      licenseClass: LicenseClass.B,
      durationMin: 30,
      questionCount: 10,
    });

    expect(exam.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          referenceId: 'SYN-EXM-00001',
          courseId: 'c1',
          passThreshold: 70,
          status: ContentPublishStatus.DRAFT,
        }),
      }),
    );
  });

  it('forces published-only exam list for trainees', async () => {
    const { prisma, exam } = makePrisma();
    exam.findMany.mockResolvedValue([]);
    exam.count.mockResolvedValue(0);

    const service = new ExamService(prisma, makeAccess());
    await service.list(
      { status: ContentPublishStatus.DRAFT, limit: 10, offset: 0 },
      false,
    );

    expect(exam.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          status: ContentPublishStatus.PUBLISHED,
        }),
      }),
    );
  });

  it('hides draft exams from trainees on getById', async () => {
    const { prisma, exam } = makePrisma();
    exam.findFirst.mockResolvedValue(null);

    const service = new ExamService(prisma, makeAccess());
    await expect(service.getById('e1', false)).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('publishes and unpublishes an existing exam', async () => {
    const { prisma, exam } = makePrisma();
    exam.findUnique.mockResolvedValue({ id: 'e1' });
    exam.update.mockResolvedValue({ id: 'e1' });

    const service = new ExamService(prisma, makeAccess());
    await service.publish('e1');
    expect(exam.update).toHaveBeenLastCalledWith(
      expect.objectContaining({
        data: { status: ContentPublishStatus.PUBLISHED },
      }),
    );

    await service.unpublish('e1');
    expect(exam.update).toHaveBeenLastCalledWith(
      expect.objectContaining({
        data: { status: ContentPublishStatus.DRAFT },
      }),
    );
  });
});
