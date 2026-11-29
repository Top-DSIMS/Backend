import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../../prisma/prisma.service';
import { UpdateFinancialSettingsDto } from './dto/update-financial-settings.dto';

@Injectable()
export class FinancialSettingsService {
  constructor(private readonly prisma: PrismaService) {}

  async get() {
    let row = await this.prisma.client.financialSettings.findFirst();
    if (!row) {
      row = await this.prisma.client.financialSettings.create({
        data: {},
      });
    }
    return row;
  }

  async update(dto: UpdateFinancialSettingsDto) {
    const current = await this.get();
    return this.prisma.client.financialSettings.update({
      where: { id: current.id },
      data: {
        ...dto,
      },
    });
  }

  async getByIdOrThrow(id: string) {
    const row = await this.prisma.client.financialSettings.findUnique({
      where: { id },
    });
    if (!row) throw new NotFoundException('Financial settings not found');
    return row;
  }
}
