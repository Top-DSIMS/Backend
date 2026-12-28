import { z } from 'zod';

export const ReviewAccidentSchema = z.object({
  trainerId: z.string().min(1),
  decision: z.enum([
    'FAULT_CONFIRMED',
    'NO_FAULT',
    'APPEAL_UPHELD',
    'APPEAL_OVERTURNED',
  ]),
});
