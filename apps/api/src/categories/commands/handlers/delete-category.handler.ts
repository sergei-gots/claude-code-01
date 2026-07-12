import { ConflictException, NotFoundException } from '@nestjs/common';
import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { Prisma } from '@expense-tracker/database';
import { CategoriesRepository } from '../../categories.repository';
import { DeleteCategoryCommand } from '../delete-category.command';

@CommandHandler(DeleteCategoryCommand)
export class DeleteCategoryHandler implements ICommandHandler<DeleteCategoryCommand> {
  constructor(private readonly categoriesRepository: CategoriesRepository) {}

  async execute(command: DeleteCategoryCommand) {
    const category = await this.categoriesRepository.findByIdForUser(
      command.id,
      command.userId,
    );
    if (!category) {
      throw new NotFoundException('Category not found');
    }

    try {
      await this.categoriesRepository.remove(command.id);
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2003') {
        throw new ConflictException('Category has existing transactions and cannot be deleted');
      }
      throw error;
    }
  }
}
