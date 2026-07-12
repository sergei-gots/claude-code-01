import { NotFoundException } from '@nestjs/common';
import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { CategoriesRepository } from '../../categories.repository';
import { GetCategoryByIdQuery } from '../get-category-by-id.query';

@QueryHandler(GetCategoryByIdQuery)
export class GetCategoryByIdHandler implements IQueryHandler<GetCategoryByIdQuery> {
  constructor(private readonly categoriesRepository: CategoriesRepository) {}

  async execute(query: GetCategoryByIdQuery) {
    const category = await this.categoriesRepository.findByIdForUser(query.id, query.userId);
    if (!category) {
      throw new NotFoundException('Category not found');
    }

    return category;
  }
}
