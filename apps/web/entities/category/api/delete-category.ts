import { deleteRequest } from '@/shared/lib/api';

export function deleteCategory(token: string, id: string): Promise<void> {
  return deleteRequest(`/categories/${id}`, token);
}
