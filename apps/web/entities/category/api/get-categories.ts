import { getJson } from '@/shared/lib/api';
import type { Category } from '../model/types';

export function getCategories(token: string): Promise<Category[]> {
  return getJson<Category[]>('/categories', token);
}
