import { ConflictException, NotFoundException } from '@nestjs/common';
import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { CategoriesRepository } from '../../categories.repository';
import { UpdateCategoryCommand } from '../update-category.command';

@CommandHandler(UpdateCategoryCommand)
export class UpdateCategoryHandler implements ICommandHandler<UpdateCategoryCommand> {
  constructor(private readonly categoriesRepository: CategoriesRepository) {}

  async execute(command: UpdateCategoryCommand) {
    const category = await this.categoriesRepository.findByIdForUser(
      command.id,
      command.userId,
    );
    if (!category) {
      throw new NotFoundException('Category not found');
    }

    if (command.name && command.name !== category.name) {
      const existing = await this.categoriesRepository.findByNameForUser(
        command.userId,
        command.name,
      );
      if (existing) {
        throw new ConflictException('Category name is already in use');
      }
    }

    return this.categoriesRepository.update(command.id, {
      name: command.name,
      color: command.color,
      icon: command.icon,
    });
  }
}
