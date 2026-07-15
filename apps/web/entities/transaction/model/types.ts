import type { Category } from '@/entities/category';

export type TransactionType = 'INCOME' | 'EXPENSE';

export type Transaction = {
  id: string;
  amount: string;
  type: TransactionType;
  description: string | null;
  date: string;
  categoryId: string;
  category: Category;
};

export type PaginationMeta = {
  page: number;
  size: number;
  total: number;
  totalPages: number;
};

export type PaginatedTransactions = {
  data: Transaction[];
  meta: PaginationMeta;
};

export type TransactionsSummary = {
  month: number;
  year: number;
  totalIncome: string;
  totalExpense: string;
  balance: string;
};

export type CreateTransactionInput = {
  amount: number;
  type: TransactionType;
  date: string;
  categoryId: string;
  description?: string;
};
