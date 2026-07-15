import { z } from 'zod';

export const createTransactionSchema = z.object({
  amount: z.coerce.number({ message: 'Amount is required' }).positive('Amount must be positive'),
  type: z.enum(['INCOME', 'EXPENSE'], { message: 'Type is required' }),
  date: z.string().min(1, 'Date is required'),
  categoryId: z.string().min(1, 'Category is required'),
  description: z.string().max(255).optional(),
});

export type CreateTransactionValues = z.infer<typeof createTransactionSchema>;
