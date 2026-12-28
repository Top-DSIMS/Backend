import { BadRequestException, Controller, Post, Req } from '@nestjs/common';
import { CreateFuelRequestSchema } from './dto/fuel-request.dto';
import { FuelService } from './fuel.service';

@Controller('api/v2/fuel')
export class FuelController {
  constructor(private readonly fuelService: FuelService) {}

  @Post('requests')
  async submit(@Req() req: any) {
    const fields: Record<string, string> = {};
    const files: Record<string, Buffer> = {};

    for await (const part of req.parts()) {
      if (part.type === 'field')
        fields[part.fieldname] = String(part.value ?? '');
      if (part.type === 'file') files[part.fieldname] = await part.toBuffer();
    }

    const parsed = CreateFuelRequestSchema.parse(fields);
    if (!files.receiptPhoto || !files.gaugePhoto) {
      throw new BadRequestException('receiptPhoto and gaugePhoto are required');
    }

    const calc = this.fuelService.calculateEntitlement({
      ...parsed,
      receiptBuffer: files.receiptPhoto,
      gaugeBuffer: files.gaugePhoto,
    });

    return this.fuelService.createFuelRequest({
      vehicleId: parsed.vehicleId,
      trainerId: parsed.trainerId,
      requestedLiters: parsed.requestedLiters,
      expectedLiters: calc.expectedLiters,
      variancePct: calc.variancePct,
      flaggedOver15Pct: calc.flaggedOver15Pct,
      receiptHash: calc.receiptSha256,
      gaugeHash: calc.gaugeSha256,
    });
  }
}
