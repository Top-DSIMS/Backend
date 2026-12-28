import { z } from 'zod';

export const UpsertVehicleSchema = z.object({
  plateNumber: z.string().min(2),
  model: z.string().min(1),
  vehicleType: z.string().min(1),
  manufacturingYear: z.coerce.number().int().min(1990),
  baselineKmPerLiter: z.coerce.number().positive().default(12.5),
  insuranceExpiryDate: z.string().optional(),
  registrationExpiryDate: z.string().optional(),
  roadworthinessExpiryDate: z.string().optional(),
});
