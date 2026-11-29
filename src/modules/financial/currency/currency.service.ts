import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../../prisma/prisma.service';
import { CreateCurrencyDto } from './dto/create-currency.dto';
import { CreateExchangeRateDto } from './dto/create-exchange-rate.dto';
import { money } from '../common/money.util';

@Injectable()
export class CurrencyService {
  constructor(private readonly prisma: PrismaService) {}

  listActive() {
    return this.prisma.client.currency.findMany({
      where: { isActive: true },
      orderBy: { code: 'asc' },
    });
  }

  listAll() {
    return this.prisma.client.currency.findMany({ orderBy: { code: 'asc' } });
  }

  async create(dto: CreateCurrencyDto) {
    const code = dto.code.toUpperCase();
    if (dto.isDefault) {
      await this.prisma.client.currency.updateMany({
        data: { isDefault: false },
      });
    }
    return this.prisma.client.currency.create({
      data: {
        code,
        name: dto.name,
        symbol: dto.symbol,
        decimalPlaces: dto.decimalPlaces ?? 2,
        isActive: dto.isActive ?? true,
        isDefault: dto.isDefault ?? false,
      },
    });
  }

  async setDefault(code: string) {
    await this.prisma.client.$transaction([
      this.prisma.client.currency.updateMany({ data: { isDefault: false } }),
      this.prisma.client.currency.update({
        where: { code: code.toUpperCase() },
        data: { isDefault: true },
      }),
    ]);
    return this.prisma.client.currency.findUnique({
      where: { code: code.toUpperCase() },
    });
  }

  async createExchangeRate(dto: CreateExchangeRateDto) {
    const from = dto.fromCode.toUpperCase();
    const to = dto.toCode.toUpperCase();
    await this.ensureCurrencyPair(from, to);
    const validFrom = dto.validFrom ? new Date(dto.validFrom) : new Date();
    return this.prisma.client.exchangeRate.create({
      data: {
        fromCode: from,
        toCode: to,
        rate: money(dto.rate),
        source: dto.source ?? 'manual',
        validFrom,
        validUntil: dto.validUntil ? new Date(dto.validUntil) : null,
      },
    });
  }

  listExchangeRates(from?: string, to?: string) {
    return this.prisma.client.exchangeRate.findMany({
      where: {
        ...(from ? { fromCode: from.toUpperCase() } : {}),
        ...(to ? { toCode: to.toUpperCase() } : {}),
      },
      orderBy: { validFrom: 'desc' },
      take: 200,
    });
  }

  private async ensureCurrencyPair(from: string, to: string) {
    const [a, b] = await Promise.all([
      this.prisma.client.currency.findUnique({ where: { code: from } }),
      this.prisma.client.currency.findUnique({ where: { code: to } }),
    ]);
    if (!a || !b) throw new BadRequestException('Unknown currency code');
  }

  async getCurrencyOrThrow(code: string) {
    const c = await this.prisma.client.currency.findUnique({
      where: { code: code.toUpperCase() },
    });
    if (!c) throw new NotFoundException('Currency not found');
    return c;
  }
}
