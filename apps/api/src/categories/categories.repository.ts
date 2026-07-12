import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class CategoriesRepository {
  constructor(private readonly prisma: PrismaService) {}

  findAllByUser(userId: string) {
    return this.prisma.category.findMany({
      where: { userId },
      orderBy: { name: 'asc' },
    });
  }

  findByIdForUser(id: string, userId: string) {
    return this.prisma.category.findFirst({ where: { id, userId } });
  }

  findByNameForUser(userId: string, name: string) {
    return this.prisma.category.findFirst({ where: { userId, name } });
  }

  create(data: { userId: string; name: string; color: string; icon: string }) {
    return this.prisma.category.create({ data });
  }

  update(id: string, data: { name?: string; color?: string; icon?: string }) {
    return this.prisma.category.update({ where: { id }, data });
  }

  remove(id: string) {
    return this.prisma.category.delete({ where: { id } });
  }
}
