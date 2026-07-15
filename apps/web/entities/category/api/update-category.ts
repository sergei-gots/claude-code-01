import { patchJson } from '@/shared/lib/api';
import type { Category, CategoryInput } from '../model/types';

export function updateCategory(
  token: string,
  id: string,
  input: CategoryInput,
): Promise<Category> {
  return patchJson<Category>(`/categories/${id}`, input, token);
}
