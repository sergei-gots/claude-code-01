import {
  ConflictException,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { Prisma } from '@expense-tracker/database';
import * as bcrypt from 'bcrypt';
import { UsersRepository } from '../../users.repository';
import { UpdateProfileCommand } from '../update-profile.command';

@CommandHandler(UpdateProfileCommand)
export class UpdateProfileHandler implements ICommandHandler<UpdateProfileCommand> {
  constructor(private readonly usersRepository: UsersRepository) {}

  async execute(command: UpdateProfileCommand) {
    const user = await this.usersRepository.findById(command.userId);
    if (!user) {
      throw new NotFoundException('User not found');
    }

    const isPasswordValid = await bcrypt.compare(command.currentPassword, user.passwordHash);
    if (!isPasswordValid) {
      throw new UnauthorizedException('Current password is incorrect');
    }

    if (command.email && command.email !== user.email) {
      const existing = await this.usersRepository.findByEmail(command.email);
      if (existing) {
        throw new ConflictException('Email is already registered');
      }
    }

    try {
      const updated = await this.usersRepository.update(command.userId, {
        name: command.name,
        email: command.email,
      });

      return { userId: updated.id, email: updated.email, name: updated.name };
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ConflictException('Email is already registered');
      }
      throw error;
    }
  }
}
