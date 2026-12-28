import { z } from 'zod';

export const AssignVehicleSchema = z.object({
  trainerId: z.string().min(1),
  reason: z.string().optional(),
});
