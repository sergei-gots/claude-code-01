import { postJson } from '@/shared/lib/api';
import type { Category, CategoryInput } from '../model/types';

export function createCategory(token: string, input: CategoryInput): Promise<Category> {
  return postJson<Category>('/categories', input, token);
}
