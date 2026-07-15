import { postJson } from '@/shared/lib/api';
import type { CreateTransactionInput, Transaction } from '../model/types';

export function createTransaction(
  token: string,
  input: CreateTransactionInput,
): Promise<Transaction> {
  return postJson<Transaction>('/transactions', input, token);
}
