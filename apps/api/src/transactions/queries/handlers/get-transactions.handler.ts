import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { TransactionsRepository } from '../../transactions.repository';
import { GetTransactionsQuery } from '../get-transactions.query';

@QueryHandler(GetTransactionsQuery)
export class GetTransactionsHandler implements IQueryHandler<GetTransactionsQuery> {
  constructor(private readonly transactionsRepository: TransactionsRepository) {}

  async execute(query: GetTransactionsQuery) {
    const page = query.page ?? 1;
    const size = query.size ?? 10;

    const { data, total } = await this.transactionsRepository.findAllByUser(query.userId, {
      dateFrom: query.dateFrom,
      dateTo: query.dateTo,
      type: query.type,
      categoryId: query.categoryId,
      page,
      size,
    });

    return {
      data,
      meta: {
        page,
        size,
        total,
        totalPages: Math.ceil(total / size),
      },
    };
  }
}
