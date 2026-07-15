import { getJson } from '@/shared/lib/api';
import type { Category } from '../model/types';

export function getCategoryById(token: string, id: string): Promise<Category> {
  return getJson<Category>(`/categories/${id}`, token);
}
