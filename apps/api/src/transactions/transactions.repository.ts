import { Injectable } from '@nestjs/common';
import { Prisma, TransactionType } from '@expense-tracker/database';
import { PrismaService } from '../prisma/prisma.service';

export interface TransactionFilters {
  dateFrom?: string;
  dateTo?: string;
  type?: TransactionType;
  categoryId?: string;
}

@Injectable()
export class TransactionsRepository {
  constructor(private readonly prisma: PrismaService) {}

  findAllByUser(userId: string, filters: TransactionFilters) {
    const where: Prisma.TransactionWhereInput = {
      userId,
      type: filters.type,
      categoryId: filters.categoryId,
      date: {
        gte: filters.dateFrom ? new Date(filters.dateFrom) : undefined,
        lte: filters.dateTo ? new Date(filters.dateTo) : undefined,
      },
    };

    return this.prisma.transaction.findMany({
      where,
      include: { category: true },
      orderBy: { date: 'desc' },
    });
  }

  findByIdForUser(id: string, userId: string) {
    return this.prisma.transaction.findFirst({
      where: { id, userId },
      include: { category: true },
    });
  }

  create(data: {
    userId: string;
    amount: number;
    type: TransactionType;
    date: string;
    categoryId: string;
    description?: string;
  }) {
    return this.prisma.transaction.create({
      data,
      include: { category: true },
    });
  }

  update(
    id: string,
    data: {
      amount?: number;
      type?: TransactionType;
      date?: string;
      categoryId?: string;
      description?: string;
    },
  ) {
    return this.prisma.transaction.update({
      where: { id },
      data,
      include: { category: true },
    });
  }

  remove(id: string) {
    return this.prisma.transaction.delete({ where: { id } });
  }

  sumByType(userId: string, dateFrom: Date, dateTo: Date) {
    return this.prisma.transaction.groupBy({
      by: ['type'],
      where: { userId, date: { gte: dateFrom, lt: dateTo } },
      _sum: { amount: true },
    });
  }

  sumByCategoryAndType(userId: string, dateFrom: Date, dateTo: Date) {
    return this.prisma.transaction.groupBy({
      by: ['categoryId', 'type'],
      where: { userId, date: { gte: dateFrom, lt: dateTo } },
      _sum: { amount: true },
    });
  }
}
