import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { ProgressService } from '../../../../src/modules/learning/progress/progress.service';
import { LearningAccessService } from '../../../../src/modules/learning/shared/learning-access.service';
import { PrismaService } from '../../../../src/prisma/prisma.service';

type Row = {
  id: string;
  lessonId: string;
  traineeProfileId: string;
  completed: boolean;
  progressPct: number;
  lastAccessedAt: Date | null;
  completedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
};

const LESSON = {
  id: 'l1',
  title: 'Lesson 1',
  moduleId: 'm1',
  sortOrder: 0,
  module: {
    id: 'm1',
    title: 'Module 1',
    courseId: 'c1',
    course: { id: 'c1', title: 'Course 1' },
  },
};

const COURSE = {
  id: 'c1',
  title: 'Course 1',
  modules: [
    {
      id: 'm1',
      title: 'Module 1',
      lessons: [
        { id: 'l1', title: 'Lesson 1', sortOrder: 0 },
        { id: 'l2', title: 'Lesson 2', sortOrder: 1 },
      ],
    },
  ],
};

function makeFake(options?: {
  profiles?: Array<{ id: string; userId: string }>;
  lessonPublished?: boolean;
}) {
  const profiles = options?.profiles ?? [{ id: 'tp1', userId: 'u1' }];
  const lessonPublished = options?.lessonPublished ?? true;
  const rows: Row[] = [];

  const attach = (row: Row) => ({ ...row, lesson: LESSON });

  const matches = (row: Row, where: Record<string, unknown> = {}) => {
    if (typeof where.id === 'string' && row.id !== where.id) return false;
    if (
      typeof where.traineeProfileId === 'string' &&
      row.traineeProfileId !== where.traineeProfileId
    ) {
      return false;
    }
    const lessonFilter = where.lessonId as
      | string
      | { in?: string[] }
      | undefined;
    if (typeof lessonFilter === 'string' && row.lessonId !== lessonFilter) {
      return false;
    }
    if (
      lessonFilter &&
      typeof lessonFilter === 'object' &&
      lessonFilter.in &&
      !lessonFilter.in.includes(row.lessonId)
    ) {
      return false;
    }
    return true;
  };

  const byComposite = (where: {
    lessonId_traineeProfileId: { lessonId: string; traineeProfileId: string };
  }) =>
    rows.find(
      (row) =>
        row.lessonId === where.lessonId_traineeProfileId.lessonId &&
        row.traineeProfileId ===
          where.lessonId_traineeProfileId.traineeProfileId,
    );

  const lessonProgress = {
    upsert: jest.fn(
      async ({
        where,
        update,
        create,
      }: {
        where: {
          lessonId_traineeProfileId: {
            lessonId: string;
            traineeProfileId: string;
          };
        };
        update: Partial<Row>;
        create: Partial<Row>;
      }) => {
        const existing = byComposite(where);
        if (existing) {
          Object.assign(existing, update, { updatedAt: new Date() });
          return attach(existing);
        }
        const now = new Date();
        const row: Row = {
          id: `p${rows.length + 1}`,
          lessonId: create.lessonId as string,
          traineeProfileId: create.traineeProfileId as string,
          completed: create.completed ?? false,
          progressPct: create.progressPct ?? 0,
          lastAccessedAt: create.lastAccessedAt ?? null,
          completedAt: create.completedAt ?? null,
          createdAt: now,
          updatedAt: now,
        };
        rows.push(row);
        return attach(row);
      },
    ),
    findUnique: jest.fn(
      async ({
        where,
      }: {
        where: { id?: string; lessonId_traineeProfileId?: unknown };
      }) => {
        if (where.id) return rows.find((row) => row.id === where.id) ?? null;
        return byComposite(where as never) ?? null;
      },
    ),
    findUniqueOrThrow: jest.fn(async ({ where }: { where: { id: string } }) => {
      const row = rows.find((item) => item.id === where.id);
      if (!row) throw new Error('not found');
      return attach(row);
    }),
    findMany: jest.fn(async ({ where }: { where?: Record<string, unknown> }) =>
      rows.filter((row) => matches(row, where ?? {})).map(attach),
    ),
    count: jest.fn(
      async ({ where }: { where?: Record<string, unknown> }) =>
        rows.filter((row) => matches(row, where ?? {})).length,
    ),
  };

  const client = {
    traineeProfile: {
      findUnique: jest.fn(
        async ({ where }: { where: { id?: string; userId?: string } }) =>
          profiles.find(
            (profile) =>
              (where.id && profile.id === where.id) ||
              (where.userId && profile.userId === where.userId),
          ) ?? null,
      ),
    },
    lesson: {
      findFirst: jest.fn(async () =>
        lessonPublished
          ? {
              id: 'l1',
              module: {
                course: {
                  materialKind: 'OFFICIAL_THEORY',
                  licenseCategory: 'AUTO',
                  licenseClass: 'B',
                },
              },
            }
          : null,
      ),
    },
    course: { findFirst: jest.fn(async () => COURSE) },
    lessonProgress,
    $transaction: jest.fn(async (arg: unknown): Promise<unknown> => {
      if (Array.isArray(arg)) return Promise.all(arg);
      return (arg as (tx: unknown) => Promise<unknown>)(client);
    }),
  };

  return { client, rows, lessonProgress, profiles };
}

function makeAccess(profiles: Array<{ id: string; userId: string }>) {
  return {
    requireTraineeLearningContext: jest.fn(async (userId: string) => {
      const profile = profiles.find((p) => p.userId === userId);
      if (!profile) {
        throw new NotFoundException('Trainee profile not found');
      }
      return {
        traineeProfileId: profile.id,
        userId: profile.userId,
        status: 'ENROLLED',
        licenseCategory: 'AUTO',
        licenseClass: 'B',
        enrollmentId: 'enr-1',
      };
    }),
    assertMaterialKindAccess: jest.fn(),
    assertCategoryMatch: jest.fn(),
  } as unknown as LearningAccessService;
}

function serviceFor(fake: ReturnType<typeof makeFake>) {
  return new ProgressService(
    {
      client: fake.client,
    } as unknown as PrismaService,
    makeAccess(fake.profiles),
  );
}

describe('ProgressService', () => {
  it('records a start and persists a single row across repeated requests', async () => {
    const fake = makeFake();
    const service = serviceFor(fake);

    await service.startLesson('u1', 'l1');
    await service.startLesson('u1', 'l1');

    expect(fake.rows).toHaveLength(1);
    expect(fake.rows[0].lastAccessedAt).toBeInstanceOf(Date);
    expect(fake.rows[0].completed).toBe(false);
  });

  it('returns persisted progress after starting a lesson', async () => {
    const fake = makeFake();
    const service = serviceFor(fake);

    await service.startLesson('u1', 'l1');
    const page = await service.getMyProgress('u1', { limit: 10, offset: 0 });

    expect(page.total).toBe(1);
    expect(page.data[0].lesson.title).toBe('Lesson 1');
  });

  it('completes a lesson once and keeps the original completion time', async () => {
    const fake = makeFake();
    const service = serviceFor(fake);

    await service.startLesson('u1', 'l1');
    const first = await service.completeLesson('u1', 'l1');
    const completedAt = first.completedAt;

    const second = await service.completeLesson('u1', 'l1');

    expect(fake.rows).toHaveLength(1);
    expect(second.completed).toBe(true);
    expect(second.completedAt).toEqual(completedAt);
    expect(first.progressPct).toBe(100);
  });

  it('computes course completion percentage from published lessons', async () => {
    const fake = makeFake();
    const service = serviceFor(fake);

    await service.completeLesson('u1', 'l1');
    const summary = await service.getCourseProgress('u1', 'c1');

    expect(summary.totalLessons).toBe(2);
    expect(summary.completedLessons).toBe(1);
    expect(summary.completionPct).toBe(50);
    expect(summary.modules[0].completionPct).toBe(50);
    expect(summary.lessons).toHaveLength(2);
  });

  it('requires a trainee profile to track progress', async () => {
    const fake = makeFake({ profiles: [] });
    const service = serviceFor(fake);

    await expect(service.startLesson('staff-1', 'l1')).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('refuses to record progress for unpublished lessons', async () => {
    const fake = makeFake({ lessonPublished: false });
    const service = serviceFor(fake);

    await expect(service.startLesson('u1', 'l1')).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it("blocks a trainee from reading another trainee's progress", async () => {
    const fake = makeFake({
      profiles: [
        { id: 'tp1', userId: 'u1' },
        { id: 'tp2', userId: 'u2' },
      ],
    });
    const service = serviceFor(fake);

    await expect(
      service.getTraineeProgress('u1', 'tp2', false, { limit: 10, offset: 0 }),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it("allows staff to read another trainee's progress", async () => {
    const fake = makeFake({
      profiles: [
        { id: 'tp1', userId: 'u1' },
        { id: 'tp2', userId: 'u2' },
      ],
    });
    const service = serviceFor(fake);
    await service.startLesson('u2', 'l1');

    const result = await service.getTraineeProgress('staff-1', 'tp2', true, {
      limit: 10,
      offset: 0,
    });

    expect(result.traineeProfileId).toBe('tp2');
    expect(result.total).toBe(1);
  });

  it('scopes the progress list to the authenticated trainee', async () => {
    const fake = makeFake({
      profiles: [
        { id: 'tp1', userId: 'u1' },
        { id: 'tp2', userId: 'u2' },
      ],
    });
    const service = serviceFor(fake);
    await service.startLesson('u1', 'l1');
    await service.startLesson('u2', 'l1');

    const page = await service.getMyProgress('u1', { limit: 10, offset: 0 });

    expect(page.total).toBe(1);
    expect(page.data[0].traineeProfileId).toBe('tp1');
  });
});
