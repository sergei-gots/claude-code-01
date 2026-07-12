import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { Prisma, TransactionType } from '@expense-tracker/database';
import { CategoriesRepository } from '../../../categories/categories.repository';
import { TransactionsRepository } from '../../transactions.repository';
import { GetTransactionsSummaryQuery } from '../get-transactions-summary.query';

function formatAmount(amount: Prisma.Decimal | null | undefined): string {
  return (amount ? Number(amount) : 0).toFixed(2);
}

@QueryHandler(GetTransactionsSummaryQuery)
export class GetTransactionsSummaryHandler implements IQueryHandler<GetTransactionsSummaryQuery> {
  constructor(
    private readonly transactionsRepository: TransactionsRepository,
    private readonly categoriesRepository: CategoriesRepository,
  ) {}

  async execute(query: GetTransactionsSummaryQuery) {
    const dateFrom = new Date(Date.UTC(query.year, query.month - 1, 1));
    const dateTo = new Date(Date.UTC(query.year, query.month, 1));

    const [totalsByType, totalsByCategory, categories] = await Promise.all([
      this.transactionsRepository.sumByType(query.userId, dateFrom, dateTo),
      this.transactionsRepository.sumByCategoryAndType(query.userId, dateFrom, dateTo),
      this.categoriesRepository.findAllByUser(query.userId),
    ]);

    const categoryNameById = new Map(categories.map((category) => [category.id, category.name]));

    const totalIncome = formatAmount(
      totalsByType.find((entry) => entry.type === TransactionType.INCOME)?._sum.amount,
    );
    const totalExpense = formatAmount(
      totalsByType.find((entry) => entry.type === TransactionType.EXPENSE)?._sum.amount,
    );

    const byCategory = totalsByCategory.map((entry) => ({
      categoryId: entry.categoryId,
      categoryName: categoryNameById.get(entry.categoryId) ?? 'Unknown',
      type: entry.type,
      total: formatAmount(entry._sum.amount),
    }));

    return {
      month: query.month,
      year: query.year,
      totalIncome,
      totalExpense,
      balance: (Number(totalIncome) - Number(totalExpense)).toFixed(2),
      byCategory,
    };
  }
}
