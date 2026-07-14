import { getJson } from '@/shared/lib/api';
import type { TransactionsSummary } from '../model/types';

export function getTransactionsSummary(
  token: string,
  { month, year }: { month: number; year: number },
): Promise<TransactionsSummary> {
  return getJson<TransactionsSummary>(`/transactions/summary?month=${month}&year=${year}`, token);
}
