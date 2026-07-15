import { getJson } from '@/shared/lib/api';
import type { PaginatedTransactions } from '../model/types';

export function getTransactions(
  token: string,
  { page = 1, size = 10 }: { page?: number; size?: number } = {},
): Promise<PaginatedTransactions> {
  return getJson<PaginatedTransactions>(`/transactions?page=${page}&size=${size}`, token);
}
