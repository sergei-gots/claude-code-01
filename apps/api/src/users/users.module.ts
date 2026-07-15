import { Module } from '@nestjs/common';
import { CqrsModule } from '@nestjs/cqrs';
import { UsersController } from './users.controller';
import { UsersRepository } from './users.repository';
import { ChangePasswordHandler } from './commands/handlers/change-password.handler';
import { CreateUserHandler } from './commands/handlers/create-user.handler';
import { UpdateProfileHandler } from './commands/handlers/update-profile.handler';
import { GetUserByEmailHandler } from './queries/handlers/get-user-by-email.handler';
import { GetUserByIdHandler } from './queries/handlers/get-user-by-id.handler';

const commandHandlers = [CreateUserHandler, UpdateProfileHandler, ChangePasswordHandler];
const queryHandlers = [GetUserByEmailHandler, GetUserByIdHandler];

@Module({
  imports: [CqrsModule],
  controllers: [UsersController],
  providers: [UsersRepository, ...commandHandlers, ...queryHandlers],
})
export class UsersModule {}
