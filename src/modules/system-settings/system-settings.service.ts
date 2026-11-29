import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { UpdateSystemSettingsDto } from './dto/update-system-settings.dto';

@Injectable()
export class SystemSettingsService {
  constructor(private readonly prisma: PrismaService) {}

  async get() {
    const settings = await this.prisma.client.systemSettings.findFirst();
    if (settings) return settings;
    return this.prisma.client.systemSettings.create({ data: {} });
  }

  async update(dto: UpdateSystemSettingsDto) {
    const settings = await this.get();
    return this.prisma.client.systemSettings.update({
      where: { id: settings.id },
      data: dto as any,
    });
  }
}
