import { Module } from '@nestjs/common';
import { CqrsModule } from '@nestjs/cqrs';
import { CategoriesController } from './categories.controller';
import { CategoriesRepository } from './categories.repository';
import { CreateCategoryHandler } from './commands/handlers/create-category.handler';
import { DeleteCategoryHandler } from './commands/handlers/delete-category.handler';
import { UpdateCategoryHandler } from './commands/handlers/update-category.handler';
import { GetCategoriesHandler } from './queries/handlers/get-categories.handler';
import { GetCategoryByIdHandler } from './queries/handlers/get-category-by-id.handler';

const commandHandlers = [CreateCategoryHandler, UpdateCategoryHandler, DeleteCategoryHandler];
const queryHandlers = [GetCategoriesHandler, GetCategoryByIdHandler];

@Module({
  imports: [CqrsModule],
  controllers: [CategoriesController],
  providers: [CategoriesRepository, ...commandHandlers, ...queryHandlers],
  exports: [CategoriesRepository],
})
export class CategoriesModule {}
