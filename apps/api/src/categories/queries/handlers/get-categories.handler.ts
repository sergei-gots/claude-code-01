import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { CategoriesRepository } from '../../categories.repository';
import { GetCategoriesQuery } from '../get-categories.query';

@QueryHandler(GetCategoriesQuery)
export class GetCategoriesHandler implements IQueryHandler<GetCategoriesQuery> {
  constructor(private readonly categoriesRepository: CategoriesRepository) {}

  execute(query: GetCategoriesQuery) {
    return this.categoriesRepository.findAllByUser(query.userId);
  }
}
