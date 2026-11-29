import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '../../../../prisma/generated/client';
import { PrismaService } from '../../../prisma/prisma.service';
import type { UpdatePaymentProviderConfigDto } from './dto/update-payment-provider-config.dto';

@Injectable()
export class PaymentProviderConfigService {
  constructor(private readonly prisma: PrismaService) {}

  list() {
    return this.prisma.client.paymentProviderConfig.findMany({
      orderBy: [{ priority: 'asc' }, { slug: 'asc' }],
    });
  }

  async update(slug: string, data: UpdatePaymentProviderConfigDto) {
    const row = await this.prisma.client.paymentProviderConfig.findUnique({
      where: { slug },
    });
    if (!row) throw new NotFoundException('Provider not found');
    return this.prisma.client.paymentProviderConfig.update({
      where: { slug },
      data: data as Prisma.PaymentProviderConfigUpdateInput,
    });
  }
}
