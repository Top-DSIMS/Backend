import crypto from 'node:crypto';
import { BadRequestException, Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class FuelService {
  constructor(private readonly prisma: PrismaService) {}

  calculateEntitlement(params: {
    previousOdometerKm: number;
    currentOdometerKm: number;
    baselineKmPerLiter: number;
    requestedLiters: number;
    receiptBuffer: Buffer;
    gaugeBuffer: Buffer;
  }) {
    if (!params.receiptBuffer.length || !params.gaugeBuffer.length) {
      throw new BadRequestException(
        'Receipt photo and fuel gauge photo are required',
      );
    }
    if (params.currentOdometerKm < params.previousOdometerKm) {
      throw new BadRequestException(
        'Current odometer cannot be lower than previous odometer',
      );
    }

    const deltaKm = params.currentOdometerKm - params.previousOdometerKm;
    const expectedLiters = Number(
      (deltaKm / params.baselineKmPerLiter).toFixed(2),
    );
    const variancePct =
      expectedLiters === 0
        ? 0
        : Number(
            (
              (Math.abs(params.requestedLiters - expectedLiters) /
                expectedLiters) *
              100
            ).toFixed(2),
          );

    return {
      deltaKm,
      expectedLiters,
      variancePct,
      flaggedOver15Pct: variancePct > 15,
      receiptSha256: crypto
        .createHash('sha256')
        .update(params.receiptBuffer)
        .digest('hex'),
      gaugeSha256: crypto
        .createHash('sha256')
        .update(params.gaugeBuffer)
        .digest('hex'),
    };
  }

  async createFuelRequest(data: Record<string, unknown>) {
    return this.prisma.client.fuelRequest.create({ data: data as any });
  }
}
