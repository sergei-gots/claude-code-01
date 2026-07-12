import { NotFoundException } from '@nestjs/common';
import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { TransactionsRepository } from '../../transactions.repository';
import { GetTransactionByIdQuery } from '../get-transaction-by-id.query';

@QueryHandler(GetTransactionByIdQuery)
export class GetTransactionByIdHandler implements IQueryHandler<GetTransactionByIdQuery> {
  constructor(private readonly transactionsRepository: TransactionsRepository) {}

  async execute(query: GetTransactionByIdQuery) {
    const transaction = await this.transactionsRepository.findByIdForUser(
      query.id,
      query.userId,
    );
    if (!transaction) {
      throw new NotFoundException('Transaction not found');
    }

    return transaction;
  }
}
