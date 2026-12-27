import { Injectable } from '@nestjs/common';
import {
  LicenseCategory,
  LicenseClass,
} from '../../../../prisma/generated/client';
import { PrismaService } from '../../../prisma/prisma.service';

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
}
