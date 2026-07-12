import { ConflictException } from '@nestjs/common';
import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { UsersRepository } from '../../users.repository';
import { CreateUserCommand } from '../create-user.command';

@CommandHandler(CreateUserCommand)
export class CreateUserHandler implements ICommandHandler<CreateUserCommand> {
  constructor(private readonly usersRepository: UsersRepository) {}

  async execute(command: CreateUserCommand) {
    const existing = await this.usersRepository.findByEmail(command.email);
    if (existing) {
      throw new ConflictException('Email is already registered');
    }

    return this.usersRepository.create({
      name: command.name,
      email: command.email,
      passwordHash: command.passwordHash,
    });
  }
}
