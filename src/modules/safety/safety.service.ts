import crypto from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class SafetyService {
  constructor(private readonly prisma: PrismaService) {}

  async reportAccident(input: {
    vehicleId: string;
    trainerId: string;
    severityLevel: 'LEVEL_1' | 'LEVEL_2' | 'LEVEL_3';
    latitude: number;
    longitude: number;
    description: string;
    photos: Buffer[];
  }) {
    const hashes = input.photos.map((buf) =>
      crypto.createHash('sha256').update(buf).digest('hex'),
    );
    const nextState =
      input.severityLevel === 'LEVEL_2' || input.severityLevel === 'LEVEL_3'
        ? 'ACCIDENT_HOLD'
        : 'OUT_OF_SERVICE';

    return this.prisma.client.$transaction(async (tx) => {
      const report = await tx.accidentReport.create({
        data: {
          vehicleId: input.vehicleId,
          trainerId: input.trainerId,
          severityLevel: input.severityLevel,
          latitude: input.latitude,
          longitude: input.longitude,
          description: input.description,
          status: 'OPEN',
        } as any,
      });

      await tx.vehicle.update({
        where: { id: input.vehicleId },
        data: { status: nextState } as any,
      });

      return { report, photoHashes: hashes, vehicleState: nextState };
    });
  }

  async reviewFault(reportId: string, trainerId: string, decision: string) {
    const isConfirmed =
      decision === 'FAULT_CONFIRMED' || decision === 'APPEAL_UPHELD';

    return this.prisma.client.$transaction(async (tx) => {
      await tx.safetyReview.create({
        data: { accidentReportId: reportId, decision } as any,
      });

      const confirmedCount = await tx.safetyReview.count({
        where: {
          decision: { in: ['FAULT_CONFIRMED', 'APPEAL_UPHELD'] },
        } as any,
      });

      return {
        reportId,
        trainerId,
        decision,
        isConfirmed,
        confirmedCount,
        safetyFlagActive: confirmedCount > 2,
      };
    });
  }
}
