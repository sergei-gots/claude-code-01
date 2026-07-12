import { NotFoundException } from '@nestjs/common';
import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { CategoriesRepository } from '../../../categories/categories.repository';
import { TransactionsRepository } from '../../transactions.repository';
import { CreateTransactionCommand } from '../create-transaction.command';

@CommandHandler(CreateTransactionCommand)
export class CreateTransactionHandler implements ICommandHandler<CreateTransactionCommand> {
  constructor(
    private readonly transactionsRepository: TransactionsRepository,
    private readonly categoriesRepository: CategoriesRepository,
  ) {}

  async execute(command: CreateTransactionCommand) {
    const category = await this.categoriesRepository.findByIdForUser(
      command.categoryId,
      command.userId,
    );
    if (!category) {
      throw new NotFoundException('Category not found');
    }

    return this.transactionsRepository.create({
      userId: command.userId,
      amount: command.amount,
      type: command.type,
      date: command.date,
      categoryId: command.categoryId,
      description: command.description,
    });
  }
}
