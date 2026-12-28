import { z } from 'zod';

export const CreateAccidentReportSchema = z.object({
  vehicleId: z.string().min(1),
  trainerId: z.string().min(1),
  severityLevel: z.enum(['LEVEL_1', 'LEVEL_2', 'LEVEL_3']),
  latitude: z.coerce.number(),
  longitude: z.coerce.number(),
  description: z.string().min(1),
});
