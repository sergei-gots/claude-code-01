import { TransactionType } from '@expense-tracker/database';

export class GetTransactionsQuery {
  constructor(
    public readonly userId: string,
    public readonly dateFrom?: string,
    public readonly dateTo?: string,
    public readonly type?: TransactionType,
    public readonly categoryId?: string,
    public readonly page?: number,
    public readonly size?: number,
  ) {}
}
