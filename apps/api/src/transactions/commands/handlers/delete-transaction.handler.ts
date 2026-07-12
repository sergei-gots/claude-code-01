import { NotFoundException } from '@nestjs/common';
import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { TransactionsRepository } from '../../transactions.repository';
import { DeleteTransactionCommand } from '../delete-transaction.command';

@CommandHandler(DeleteTransactionCommand)
export class DeleteTransactionHandler implements ICommandHandler<DeleteTransactionCommand> {
  constructor(private readonly transactionsRepository: TransactionsRepository) {}

  async execute(command: DeleteTransactionCommand) {
    const transaction = await this.transactionsRepository.findByIdForUser(
      command.id,
      command.userId,
    );
    if (!transaction) {
      throw new NotFoundException('Transaction not found');
    }

    await this.transactionsRepository.remove(command.id);
  }
}
