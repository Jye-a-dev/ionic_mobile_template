import { z } from 'zod';

export const createTaskSchema = z.object({
  title: z.string().trim().min(2, 'Tiêu đề cần ít nhất 2 ký tự').max(80, 'Tiêu đề tối đa 80 ký tự'),
  category: z.enum(['ui', 'native', 'network']).default('ui'),
});

export type CreateTaskInput = z.infer<typeof createTaskSchema>;
