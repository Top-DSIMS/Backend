import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  EnrollmentStatus,
  LicenseClass,
  Prisma,
} from '../../../../prisma/generated/client';
import { PrismaService } from '../../../prisma/prisma.service';
import { generateReferenceId } from '../../../utils/reference-id';
import {
  CHECKLIST_REFERENCE_PREFIX,
  DEFAULT_PRACTICAL_PASS_THRESHOLD,
  SKILL_REFERENCE_PREFIX,
} from '../shared/learning.constants';
import {
  CreateChecklistDto,
  CreateChecklistItemDto,
} from './dto/create-checklist.dto';
import {
  ListChecklistsQueryDto,
  UpdateChecklistItemDto,
} from './dto/list-checklists-query.dto';
import { UpdateChecklistDto } from './dto/update-checklist.dto';

function checklistInclude(includeInactiveItems: boolean) {
  return {
    items: {
      ...(includeInactiveItems ? {} : { where: { isActive: true } }),
      orderBy: [{ sortOrder: 'asc' as const }, { createdAt: 'asc' as const }],
    },
    _count: {
      select: { items: true, assessments: true },
    },
  } satisfies Prisma.CompetencyChecklistInclude;
}

@Injectable()
export class ChecklistService {
  constructor(private readonly prisma: PrismaService) {}

  async create(actorUserId: string, dto: CreateChecklistDto) {
    if (dto.items?.length) {
      this.assertUniqueItemKeys(dto.items);
    }

    return this.prisma.client.$transaction(async (tx) => {
      const checklistRef = await generateReferenceId(
        this.prisma.client,
        'competencyChecklist',
        CHECKLIST_REFERENCE_PREFIX,
      );

      const created = await tx.competencyChecklist.create({
        data: {
          referenceId: checklistRef,
          licenseClass: dto.licenseClass,
          title: dto.title.trim(),
          description: dto.description?.trim() ?? null,
          passThreshold: dto.passThreshold ?? DEFAULT_PRACTICAL_PASS_THRESHOLD,
          isActive: dto.isActive ?? true,
          createdById: actorUserId,
        },
      });

      if (dto.items?.length) {
        for (let idx = 0; idx < dto.items.length; idx++) {
          const item = dto.items[idx];
          await this.createSkillRow(
            tx,
            created.id,
            dto.licenseClass,
            item,
            item.sortOrder ?? idx,
          );
        }
      }

      return tx.competencyChecklist.findUniqueOrThrow({
        where: { id: created.id },
        include: checklistInclude(true),
      });
    });
  }

  async list(query: ListChecklistsQueryDto, includeInactive: boolean) {
    const limit = Math.min(query.limit ?? 20, 100);
    const offset = query.offset ?? 0;

    const where: Prisma.CompetencyChecklistWhereInput = {
      ...(includeInactive
        ? query.isActive !== undefined
          ? { isActive: query.isActive }
          : {}
        : { isActive: true }),
      ...(query.licenseClass ? { licenseClass: query.licenseClass } : {}),
      ...(query.search
        ? {
            OR: [
              { title: { contains: query.search, mode: 'insensitive' } },
              { description: { contains: query.search, mode: 'insensitive' } },
            ],
          }
        : {}),
    };

    const [data, total] = await this.prisma.client.$transaction([
      this.prisma.client.competencyChecklist.findMany({
        where,
        include: checklistInclude(includeInactive),
        orderBy: [{ licenseClass: 'asc' }, { createdAt: 'desc' }],
        take: limit,
        skip: offset,
      }),
      this.prisma.client.competencyChecklist.count({ where }),
    ]);

    return { data, total, limit, offset };
  }

  async getByLicenseClass(licenseClassRaw: string, traineeProfileId?: string) {
    const licenseClass = this.parseLicenseClass(licenseClassRaw);

    if (traineeProfileId) {
      await this.assertTraineeRegisteredForLicenseClass(
        traineeProfileId,
        licenseClass,
      );
    }

    const checklists = await this.prisma.client.competencyChecklist.findMany({
      where: {
        licenseClass,
        isActive: true,
      },
      include: checklistInclude(false),
      orderBy: { createdAt: 'desc' },
    });

    return {
      licenseClass,
      checklists,
    };
  }

  async getById(id: string, includeInactive: boolean) {
    const checklist = await this.prisma.client.competencyChecklist.findFirst({
      where: {
        id,
        ...(includeInactive ? {} : { isActive: true }),
      },
      include: checklistInclude(includeInactive),
    });

    if (!checklist) {
      throw new NotFoundException('Competency checklist not found');
    }

    return checklist;
  }

  async update(id: string, dto: UpdateChecklistDto) {
    const existing = await this.prisma.client.competencyChecklist.findUnique({
      where: { id },
      select: { id: true },
    });
    if (!existing) {
      throw new NotFoundException('Competency checklist not found');
    }

    return this.prisma.client.competencyChecklist.update({
      where: { id },
      data: {
        ...(dto.title !== undefined ? { title: dto.title.trim() } : {}),
        ...(dto.description !== undefined
          ? { description: dto.description.trim() }
          : {}),
        ...(dto.passThreshold !== undefined
          ? { passThreshold: dto.passThreshold }
          : {}),
        ...(dto.isActive !== undefined ? { isActive: dto.isActive } : {}),
      },
      include: checklistInclude(true),
    });
  }

  async addItem(checklistId: string, dto: CreateChecklistItemDto) {
    const checklist = await this.prisma.client.competencyChecklist.findUnique({
      where: { id: checklistId },
      select: { id: true, licenseClass: true },
    });
    if (!checklist) {
      throw new NotFoundException('Competency checklist not found');
    }

    return this.prisma.client.$transaction((tx) =>
      this.createSkillRow(
        tx,
        checklist.id,
        checklist.licenseClass,
        dto,
        dto.sortOrder ?? 0,
      ),
    );
  }

  async updateItem(
    checklistId: string,
    itemId: string,
    dto: UpdateChecklistItemDto,
  ) {
    const existing = await this.prisma.client.skill.findFirst({
      where: { id: itemId, checklistId },
    });
    if (!existing) {
      throw new NotFoundException('Checklist competency item not found');
    }

    try {
      return await this.prisma.client.skill.update({
        where: { id: itemId },
        data: {
          ...(dto.skillGroup !== undefined
            ? { skillGroup: dto.skillGroup.trim() }
            : {}),
          ...(dto.name !== undefined ? { name: dto.name.trim() } : {}),
          ...(dto.description !== undefined
            ? { description: dto.description.trim() }
            : {}),
          ...(dto.maxScore !== undefined ? { maxScore: dto.maxScore } : {}),
          ...(dto.sortOrder !== undefined ? { sortOrder: dto.sortOrder } : {}),
          ...(dto.isActive !== undefined ? { isActive: dto.isActive } : {}),
        },
      });
    } catch (error) {
      if (this.isUniqueConstraintError(error)) {
        throw new ConflictException(
          'A competency item with this group and name already exists for this license class',
        );
      }
      throw error;
    }
  }

  async deactivateItem(checklistId: string, itemId: string) {
    const existing = await this.prisma.client.skill.findFirst({
      where: { id: itemId, checklistId },
    });
    if (!existing) {
      throw new NotFoundException('Checklist competency item not found');
    }

    return this.prisma.client.skill.update({
      where: { id: itemId },
      data: { isActive: false },
    });
  }

  private parseLicenseClass(raw: string): LicenseClass {
    const normalized = raw.trim().toUpperCase();
    const values = Object.values(LicenseClass) as string[];
    if (!values.includes(normalized)) {
      throw new BadRequestException(
        `Invalid license class "${raw}". Expected one of: ${values.join(', ')}`,
      );
    }
    return normalized as LicenseClass;
  }

  private async assertTraineeRegisteredForLicenseClass(
    traineeProfileId: string,
    licenseClass: LicenseClass,
  ) {
    const trainee = await this.prisma.client.traineeProfile.findFirst({
      where: { id: traineeProfileId, deletedAt: null },
      select: { id: true },
    });
    if (!trainee) {
      throw new NotFoundException('Trainee profile not found');
    }

    const matchingEnrollment = await this.prisma.client.enrollment.findFirst({
      where: {
        traineeProfileId,
        licenseClass,
        deletedAt: null,
        status: {
          notIn: [EnrollmentStatus.CANCELLED, EnrollmentStatus.SUSPENDED],
        },
      },
      select: { id: true },
    });

    if (!matchingEnrollment) {
      throw new BadRequestException(
        `Trainee is not registered for license class ${licenseClass}`,
      );
    }
  }

  private assertUniqueItemKeys(items: CreateChecklistItemDto[]) {
    const seen = new Set<string>();
    for (const item of items) {
      const key = `${item.skillGroup.trim().toLowerCase()}::${item.name.trim().toLowerCase()}`;
      if (seen.has(key)) {
        throw new BadRequestException(
          `Duplicate competency item "${item.name}" in group "${item.skillGroup}"`,
        );
      }
      seen.add(key);
    }
  }

  private async createSkillRow(
    tx: Prisma.TransactionClient,
    checklistId: string,
    licenseClass: LicenseClass,
    dto: CreateChecklistItemDto,
    sortOrder: number,
  ) {
    const referenceId = await generateReferenceId(
      this.prisma.client,
      'skill',
      SKILL_REFERENCE_PREFIX,
    );

    try {
      return await tx.skill.create({
        data: {
          referenceId,
          checklistId,
          licenseClass,
          skillGroup: dto.skillGroup.trim(),
          name: dto.name.trim(),
          description: dto.description?.trim() ?? null,
          maxScore: dto.maxScore ?? 4,
          sortOrder,
          isActive: dto.isActive ?? true,
        },
      });
    } catch (error) {
      if (this.isUniqueConstraintError(error)) {
        throw new ConflictException(
          `Competency "${dto.name}" in group "${dto.skillGroup}" already exists for license class ${licenseClass}`,
        );
      }
      throw error;
    }
  }

  private isUniqueConstraintError(error: unknown): boolean {
    if (error === null || typeof error !== 'object') return false;
    return (error as { code?: string }).code === 'P2002';
  }
}
