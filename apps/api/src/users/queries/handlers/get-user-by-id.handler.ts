import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { UsersRepository } from '../../users.repository';
import { GetUserByIdQuery } from '../get-user-by-id.query';

@QueryHandler(GetUserByIdQuery)
export class GetUserByIdHandler implements IQueryHandler<GetUserByIdQuery> {
  constructor(private readonly usersRepository: UsersRepository) {}

  execute(query: GetUserByIdQuery) {
    return this.usersRepository.findById(query.id);
  }
}
