import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { LicenseClass } from '../../../../prisma/generated/client';
import { ChecklistService } from '../../../../src/modules/learning/checklists/checklist.service';
import type { PrismaService } from '../../../../src/prisma/prisma.service';

let seq = 1;
jest.mock('../../../../src/utils/reference-id', () => ({
  generateReferenceId: jest.fn(
    async (_prisma: unknown, _t: unknown, p: string) =>
      `SYN-${p}-${String(seq++).padStart(5, '0')}`,
  ),
}));

describe('ChecklistService', () => {
  let service: ChecklistService;
  let prismaClient: {
    competencyChecklist: {
      create: jest.Mock;
      findMany: jest.Mock;
      findFirst: jest.Mock;
      findUnique: jest.Mock;
      findUniqueOrThrow: jest.Mock;
      update: jest.Mock;
      count: jest.Mock;
    };
    skill: {
      create: jest.Mock;
      findFirst: jest.Mock;
      update: jest.Mock;
    };
    traineeProfile: {
      findFirst: jest.Mock;
    };
    enrollment: {
      findFirst: jest.Mock;
    };
    referenceSequence: {
      upsert: jest.Mock;
    };
    $transaction: jest.Mock;
  };
  let refCounter: number;

  beforeEach(() => {
    refCounter = 1;
    prismaClient = {
      competencyChecklist: {
        create: jest.fn(),
        findMany: jest.fn(),
        findFirst: jest.fn(),
        findUnique: jest.fn(),
        findUniqueOrThrow: jest.fn(),
        update: jest.fn(),
        count: jest.fn(),
      },
      skill: {
        create: jest.fn(),
        findFirst: jest.fn(),
        update: jest.fn(),
      },
      traineeProfile: {
        findFirst: jest.fn(),
      },
      enrollment: {
        findFirst: jest.fn(),
      },
      referenceSequence: {
        upsert: jest.fn().mockImplementation(async () => ({
          lastNumber: refCounter++,
        })),
      },
      $transaction: jest.fn(),
    };

    prismaClient.$transaction.mockImplementation(async (arg: unknown) => {
      if (typeof arg === 'function') {
        return (arg as (tx: typeof prismaClient) => Promise<unknown>)(
          prismaClient,
        );
      }
      return Promise.all(arg as Promise<unknown>[]);
    });

    (
      prismaClient.competencyChecklist as unknown as Record<string, jest.Mock>
    ).count = jest.fn().mockResolvedValue(0);
    (prismaClient.skill as unknown as Record<string, jest.Mock>).count = jest
      .fn()
      .mockResolvedValue(0);

    service = new ChecklistService({
      client: prismaClient,
    } as unknown as PrismaService);
  });

  it('creates a competency checklist with items for a license class', async () => {
    prismaClient.competencyChecklist.create.mockResolvedValue({
      id: 'chk-1',
      licenseClass: LicenseClass.B,
    });
    prismaClient.skill.create.mockResolvedValue({ id: 'skl-1' });
    prismaClient.competencyChecklist.findUniqueOrThrow.mockResolvedValue({
      id: 'chk-1',
      licenseClass: LicenseClass.B,
      title: 'Class B Checklist',
      items: [{ id: 'skl-1', name: 'Mirror checks', isActive: true }],
    });

    const result = await service.create('admin-1', {
      licenseClass: LicenseClass.B,
      title: 'Class B Checklist',
      items: [
        {
          skillGroup: 'vehicle_control',
          name: 'Mirror checks',
          maxScore: 4,
        },
      ],
    });

    expect(prismaClient.competencyChecklist.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          licenseClass: LicenseClass.B,
          title: 'Class B Checklist',
          passThreshold: 70,
          createdById: 'admin-1',
        }),
      }),
    );
    expect(prismaClient.skill.create).toHaveBeenCalledTimes(1);
    expect(result.items).toHaveLength(1);
  });

  it('rejects duplicate competency items in create payload', async () => {
    await expect(
      service.create('admin-1', {
        licenseClass: LicenseClass.B,
        title: 'Class B Checklist',
        items: [
          { skillGroup: 'control', name: 'Steering' },
          { skillGroup: 'control', name: 'Steering' },
        ],
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it('retrieves active checklists and active items by license class', async () => {
    prismaClient.competencyChecklist.findMany.mockResolvedValue([
      {
        id: 'chk-b',
        licenseClass: LicenseClass.B,
        isActive: true,
        items: [{ id: 'skl-1', isActive: true }],
      },
    ]);

    const result = await service.getByLicenseClass('b');

    expect(result.licenseClass).toBe(LicenseClass.B);
    expect(prismaClient.competencyChecklist.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { licenseClass: LicenseClass.B, isActive: true },
        include: expect.objectContaining({
          items: expect.objectContaining({
            where: { isActive: true },
          }),
        }),
      }),
    );
  });

  it('rejects invalid license class values', async () => {
    await expect(service.getByLicenseClass('Z')).rejects.toThrow(
      BadRequestException,
    );
  });

  it('validates trainee enrollment license class when traineeProfileId is provided', async () => {
    prismaClient.traineeProfile.findFirst.mockResolvedValue({ id: 'tp-1' });
    prismaClient.enrollment.findFirst.mockResolvedValue(null);

    await expect(service.getByLicenseClass('C', 'tp-1')).rejects.toThrow(
      BadRequestException,
    );
  });

  it('excludes inactive items when non-staff retrieves checklist by ID', async () => {
    prismaClient.competencyChecklist.findFirst.mockResolvedValue({
      id: 'chk-1',
      isActive: true,
      items: [{ id: 'skl-active', isActive: true }],
    });

    await service.getById('chk-1', false);

    expect(prismaClient.competencyChecklist.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'chk-1', isActive: true },
        include: expect.objectContaining({
          items: expect.objectContaining({
            where: { isActive: true },
          }),
        }),
      }),
    );
  });

  it('throws ConflictException when adding duplicate skill item', async () => {
    prismaClient.competencyChecklist.findUnique.mockResolvedValue({
      id: 'chk-1',
      licenseClass: LicenseClass.B,
    });
    prismaClient.skill.create.mockRejectedValue({ code: 'P2002' });

    await expect(
      service.addItem('chk-1', {
        skillGroup: 'control',
        name: 'Clutch control',
      }),
    ).rejects.toThrow(ConflictException);
  });

  it('soft-deactivates a checklist item', async () => {
    prismaClient.skill.findFirst.mockResolvedValue({
      id: 'skl-1',
      checklistId: 'chk-1',
    });
    prismaClient.skill.update.mockResolvedValue({
      id: 'skl-1',
      isActive: false,
    });

    const updated = await service.deactivateItem('chk-1', 'skl-1');
    expect(updated.isActive).toBe(false);
  });

  it('throws NotFoundException when deactivating missing item', async () => {
    prismaClient.skill.findFirst.mockResolvedValue(null);
    await expect(service.deactivateItem('chk-1', 'missing')).rejects.toThrow(
      NotFoundException,
    );
  });
});
