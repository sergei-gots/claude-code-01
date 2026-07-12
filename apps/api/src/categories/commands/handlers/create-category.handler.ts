import { ConflictException } from '@nestjs/common';
import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { CategoriesRepository } from '../../categories.repository';
import { CreateCategoryCommand } from '../create-category.command';

@CommandHandler(CreateCategoryCommand)
export class CreateCategoryHandler implements ICommandHandler<CreateCategoryCommand> {
  constructor(private readonly categoriesRepository: CategoriesRepository) {}

  async execute(command: CreateCategoryCommand) {
    const existing = await this.categoriesRepository.findByNameForUser(
      command.userId,
      command.name,
    );
    if (existing) {
      throw new ConflictException('Category name is already in use');
    }

    return this.categoriesRepository.create({
      userId: command.userId,
      name: command.name,
      color: command.color,
      icon: command.icon,
    });
  }
}
