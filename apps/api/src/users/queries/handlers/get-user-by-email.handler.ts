import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { UsersRepository } from '../../users.repository';
import { GetUserByEmailQuery } from '../get-user-by-email.query';

@QueryHandler(GetUserByEmailQuery)
export class GetUserByEmailHandler implements IQueryHandler<GetUserByEmailQuery> {
  constructor(private readonly usersRepository: UsersRepository) {}

  execute(query: GetUserByEmailQuery) {
    return this.usersRepository.findByEmail(query.email);
  }
}
