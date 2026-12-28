import { z } from 'zod';

export const CreateWorkOrderSchema = z.object({
  vehicleId: z.string().min(1),
  triggerType: z.enum(['DAYS_180', 'KM_5000', 'EMERGENCY', 'ACCIDENT']),
  workshopName: z.string().min(1),
  description: z.string().min(1),
});
