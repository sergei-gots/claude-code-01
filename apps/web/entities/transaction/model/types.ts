export type TransactionType = 'INCOME' | 'EXPENSE';

export type Category = {
  id: string;
  name: string;
  color: string;
  icon: string;
};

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
