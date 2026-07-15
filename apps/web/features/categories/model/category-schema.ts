import { z } from 'zod';

export const categorySchema = z.object({
  name: z.string().min(1, 'Name is required').max(50, 'Name is too long'),
  color: z
    .string()
    .regex(/^#[0-9a-fA-F]{6}$/, 'Must be a valid hex color, e.g. #3B82F6'),
  icon: z.string().min(1, 'Icon is required').max(50, 'Icon is too long'),
});

export type CategoryValues = z.infer<typeof categorySchema>;
