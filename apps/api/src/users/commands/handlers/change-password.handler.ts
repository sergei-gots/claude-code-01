import { BadRequestException, NotFoundException, UnauthorizedException } from '@nestjs/common';
import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import * as bcrypt from 'bcrypt';
import { UsersRepository } from '../../users.repository';
import { ChangePasswordCommand } from '../change-password.command';

const SALT_ROUNDS = 10;

@CommandHandler(ChangePasswordCommand)
export class ChangePasswordHandler implements ICommandHandler<ChangePasswordCommand> {
  constructor(private readonly usersRepository: UsersRepository) {}

  async execute(command: ChangePasswordCommand) {
    if (command.newPassword !== command.confirmNewPassword) {
      throw new BadRequestException('Passwords do not match');
    }

    const user = await this.usersRepository.findById(command.userId);
    if (!user) {
      throw new NotFoundException('User not found');
    }

    const isPasswordValid = await bcrypt.compare(command.currentPassword, user.passwordHash);
    if (!isPasswordValid) {
      throw new UnauthorizedException('Current password is incorrect');
    }

    const passwordHash = await bcrypt.hash(command.newPassword, SALT_ROUNDS);
    await this.usersRepository.update(command.userId, { passwordHash });

    return { success: true };
  }
}
