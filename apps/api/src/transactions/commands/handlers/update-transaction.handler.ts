import { NotFoundException } from '@nestjs/common';
import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { CategoriesRepository } from '../../../categories/categories.repository';
import { TransactionsRepository } from '../../transactions.repository';
import { UpdateTransactionCommand } from '../update-transaction.command';

@CommandHandler(UpdateTransactionCommand)
export class UpdateTransactionHandler implements ICommandHandler<UpdateTransactionCommand> {
  constructor(
    private readonly transactionsRepository: TransactionsRepository,
    private readonly categoriesRepository: CategoriesRepository,
  ) {}

  async execute(command: UpdateTransactionCommand) {
    const transaction = await this.transactionsRepository.findByIdForUser(
      command.id,
      command.userId,
    );
    if (!transaction) {
      throw new NotFoundException('Transaction not found');
    }

    if (command.categoryId) {
      const category = await this.categoriesRepository.findByIdForUser(
        command.categoryId,
        command.userId,
      );
      if (!category) {
        throw new NotFoundException('Category not found');
      }
    }

    return this.transactionsRepository.update(command.id, {
      amount: command.amount,
      type: command.type,
      date: command.date,
      categoryId: command.categoryId,
      description: command.description,
    });
  }
}
