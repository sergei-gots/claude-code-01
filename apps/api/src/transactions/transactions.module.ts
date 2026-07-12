import { Module } from '@nestjs/common';
import { CqrsModule } from '@nestjs/cqrs';
import { CategoriesModule } from '../categories/categories.module';
import { TransactionsController } from './transactions.controller';
import { TransactionsRepository } from './transactions.repository';
import { CreateTransactionHandler } from './commands/handlers/create-transaction.handler';
import { DeleteTransactionHandler } from './commands/handlers/delete-transaction.handler';
import { UpdateTransactionHandler } from './commands/handlers/update-transaction.handler';
import { GetTransactionByIdHandler } from './queries/handlers/get-transaction-by-id.handler';
import { GetTransactionsHandler } from './queries/handlers/get-transactions.handler';
import { GetTransactionsSummaryHandler } from './queries/handlers/get-transactions-summary.handler';

const commandHandlers = [CreateTransactionHandler, UpdateTransactionHandler, DeleteTransactionHandler];
const queryHandlers = [GetTransactionsHandler, GetTransactionByIdHandler, GetTransactionsSummaryHandler];

@Module({
  imports: [CqrsModule, CategoriesModule],
  controllers: [TransactionsController],
  providers: [TransactionsRepository, ...commandHandlers, ...queryHandlers],
})
export class TransactionsModule {}
