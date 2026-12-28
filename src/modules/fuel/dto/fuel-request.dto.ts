import { z } from 'zod';

export const CreateFuelRequestSchema = z.object({
  vehicleId: z.string().min(1),
  trainerId: z.string().min(1),
  previousOdometerKm: z.coerce.number().int().nonnegative(),
  currentOdometerKm: z.coerce.number().int().nonnegative(),
  baselineKmPerLiter: z.coerce.number().positive(),
  requestedLiters: z.coerce.number().positive(),
});
