import { Injectable, NotFoundException } from '@nestjs/common';
import {
  LicenseCategory,
  LicenseClass,
  Prisma,
} from '../../../../prisma/generated/client';
import { PrismaService } from '../../../prisma/prisma.service';
import { generateReferenceId } from '../../../utils/reference-id';
import {
  CreateTrainingPackageDto,
  UpdateTrainingPackageDto,
} from './dto/upsert-training-package.dto';

@Injectable()
export class TrainingPackageService {
  constructor(private readonly prisma: PrismaService) {}

  list(params: {
    branchId?: string;
    licenseClass?: LicenseClass;
    licenseCategory?: LicenseCategory;
    limit?: number;
    offset?: number;
  }) {
    const limit = Math.min(params.limit ?? 50, 100);
    const offset = params.offset ?? 0;
    const where = {
      isActive: true,
      deletedAt: null,
      ...(params.branchId ? { branchId: params.branchId } : {}),
      ...(params.licenseClass ? { licenseClass: params.licenseClass } : {}),
      ...(params.licenseCategory
        ? { licenseCategory: params.licenseCategory }
        : {}),
    };
    return this.prisma.client
      .$transaction([
        this.prisma.client.trainingPackage.findMany({
          where,
          orderBy: { name: 'asc' },
          take: limit,
          skip: offset,
          include: { branch: { select: { id: true, name: true, code: true } } },
        }),
        this.prisma.client.trainingPackage.count({ where }),
      ])
      .then(([data, total]) => ({ data, total, limit, offset }));
  }

  findById(id: string) {
    return this.prisma.client.trainingPackage.findFirst({
      where: { id, deletedAt: null, isActive: true },
      include: { branch: true },
    });
  }

  async create(dto: CreateTrainingPackageDto) {
    const referenceId = await generateReferenceId(
      this.prisma.client,
      'trainingPackage',
      'TPK',
    );
    return this.prisma.client.trainingPackage.create({
      data: {
        referenceId,
        name: dto.name,
        licenseClass: dto.licenseClass,
        licenseCategory: dto.licenseCategory,
        basePrice: dto.basePrice,
        branchId: dto.branchId,
        packageType: dto.packageType,
        theoryLessonCount: dto.theoryLessonCount ?? 0,
        practicalLessonCount: dto.practicalLessonCount ?? 0,
        currencyCode: dto.currencyCode ?? 'ETB',
        description: dto.description,
      },
    });
  }

  async update(id: string, dto: UpdateTrainingPackageDto) {
    const existing = await this.prisma.client.trainingPackage.findFirst({
      where: { id, deletedAt: null },
    });
    if (!existing) throw new NotFoundException('Training package not found');
    const data: Prisma.TrainingPackageUpdateInput = {
      name: dto.name,
      basePrice: dto.basePrice,
      theoryLessonCount: dto.theoryLessonCount,
      practicalLessonCount: dto.practicalLessonCount,
      description: dto.description,
      isActive: dto.isActive,
    };
    return this.prisma.client.trainingPackage.update({
      where: { id },
      data,
    });
  }
}
